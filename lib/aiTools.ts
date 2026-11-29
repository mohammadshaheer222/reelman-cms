import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import Package from '@/models/Package';
import { TokenPayload } from '@/lib/auth';

/**
 * Builds user-scoped query filter.
 * Admins have visibility into studio-wide clients.
 * Staff members are restricted to records created by or assigned to them.
 */
function buildUserScope(user: TokenPayload): Record<string, unknown> {
  if (user.role === 'admin') {
    return {};
  }
  const userObjId = mongoose.Types.ObjectId.isValid(user.userId)
    ? new mongoose.Types.ObjectId(user.userId)
    : user.userId;
  return {
    $or: [{ createdBy: userObjId }, { assignedTo: userObjId }],
  };
}

/**
 * Tool 1: Get Business Summary
 */
export async function getBusinessSummary(
  user: TokenPayload,
  _args: Record<string, unknown>
) {
  await connectDB();
  const userScope = buildUserScope(user);

  const [statuses, totalClients, archivedClients, revenueAgg, statusCountsAgg] =
    await Promise.all([
      Status.find({ isActive: { $ne: false } }).sort({ order: 1 }).lean(),
      Client.countDocuments({ isArchived: false, ...userScope }),
      Client.countDocuments({ isArchived: true, ...userScope }),
      Client.aggregate([
        { $match: { isArchived: false, ...userScope } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: { $ifNull: ['$workPrice', 0] } },
            totalAdvance: { $sum: { $ifNull: ['$advancePaid', 0] } },
          },
        },
      ]),
      Client.aggregate([
        { $match: { isArchived: false, ...userScope } },
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
            totalValue: { $sum: { $ifNull: ['$workPrice', 0] } },
          },
        },
      ]),
    ]);

  const totalRevenue = revenueAgg[0]?.totalRevenue || 0;
  const totalAdvance = revenueAgg[0]?.totalAdvance || 0;
  const pendingPayments = Math.max(0, totalRevenue - totalAdvance);

  const aggMap = new Map<string, { count: number; totalValue: number }>();
  statusCountsAgg.forEach((item) => {
    if (item._id) {
      aggMap.set(item._id.toString(), {
        count: item.count,
        totalValue: item.totalValue,
      });
    }
  });

  const statusBreakdown = statuses.map((s) => {
    const data = aggMap.get(s._id.toString()) || { count: 0, totalValue: 0 };
    return {
      name: s.name,
      count: data.count,
      totalValue: data.totalValue,
    };
  });

  return {
    success: true,
    data: {
      totalClients,
      archivedClients,
      totalRevenue,
      totalAdvanceCollected: totalAdvance,
      pendingPayments,
      statusBreakdown,
      note: 'Financial figures are calculated directly from active client records in the database.',
    },
  };
}

/**
 * Tool 2: Query Clients with multi-filter
 */
export async function queryClients(
  user: TokenPayload,
  args: {
    statusName?: string;
    paymentStatus?: 'unpaid' | 'advance-received' | 'partially-paid' | 'fully-paid' | 'pending';
    district?: string;
    location?: string;
    month?: string; // YYYY-MM
    date?: string; // YYYY-MM-DD
    search?: string;
    isArchived?: boolean;
    hasPendingPayment?: boolean;
    limit?: number;
  }
) {
  await connectDB();
  const userScope = buildUserScope(user);

  const query: Record<string, unknown> = {
    isArchived: args.isArchived === true ? true : false,
    ...userScope,
  };

  // Status filter by name
  if (args.statusName && args.statusName.trim()) {
    const escaped = args.statusName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchedStatuses = await Status.find({
      name: { $regex: new RegExp(escaped, 'i') },
    }).lean();
    if (matchedStatuses.length > 0) {
      query.status = { $in: matchedStatuses.map((s) => s._id) };
    }
  }

  // Payment status
  if (args.paymentStatus) {
    if (args.paymentStatus === 'pending') {
      query.paymentStatus = { $in: ['unpaid', 'partially-paid', 'advance-received'] };
    } else {
      query.paymentStatus = args.paymentStatus;
    }
  }

  // Pending payment filter (workPrice > advancePaid)
  if (args.hasPendingPayment === true) {
    query.$expr = { $gt: [{ $ifNull: ['$workPrice', 0] }, { $ifNull: ['$advancePaid', 0] }] };
  }

  // District
  if (args.district && args.district.trim()) {
    query.district = { $regex: new RegExp(args.district.trim(), 'i') };
  }

  // Location
  if (args.location && args.location.trim()) {
    query.location = { $regex: new RegExp(args.location.trim(), 'i') };
  }

  // Month filter (e.g. "2026-12" or "2026-11")
  if (args.month && args.month.trim()) {
    const m = args.month.trim();
    const monthRegex = new RegExp(`^${m}`);
    query.$or = [{ date: { $regex: monthRegex } }, { dates: { $elemMatch: { $regex: monthRegex } } }];
  }

  // Specific date
  if (args.date && args.date.trim()) {
    const d = args.date.trim();
    query.$or = [{ date: d }, { dates: d }];
  }

  // Search keyword across name, phone, clientId, requirements
  if (args.search && args.search.trim()) {
    const escaped = args.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.$or = [
      { name: { $regex: escaped, $options: 'i' } },
      { phone: { $regex: escaped, $options: 'i' } },
      { clientId: { $regex: escaped, $options: 'i' } },
      { district: { $regex: escaped, $options: 'i' } },
      { location: { $regex: escaped, $options: 'i' } },
    ];
  }

  const limit = Math.min(Math.max(args.limit || 20, 1), 50);

  const clients = await Client.find(query)
    .select('clientId name phone date dates district location requirements packageDetails workPrice advancePaid paymentStatus status createdAt')
    .populate('status', 'name color')
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();

  const formatted = clients.map((c) => {
    const statusObj = c.status as unknown as { name?: string; color?: string } | undefined;
    const workPrice = c.workPrice || 0;
    const advancePaid = c.advancePaid || 0;
    const pendingBalance = Math.max(0, workPrice - advancePaid);

    return {
      clientId: c.clientId,
      name: c.name || 'Unnamed Client',
      phone: c.phone || 'N/A',
      dates: c.dates && c.dates.length > 0 ? c.dates : c.date ? [c.date] : [],
      district: c.district || 'Unspecified',
      location: c.location || '',
      requirements: c.requirements || [],
      packageDetails: c.packageDetails || '',
      workPrice,
      advancePaid,
      pendingBalance,
      paymentStatus: c.paymentStatus || 'unpaid',
      status: statusObj?.name || 'Unknown',
    };
  });

  return {
    success: true,
    count: formatted.length,
    clients: formatted,
  };
}

/**
 * Tool 3: Get Client Details (full deep dive)
 */
export async function getClientDetails(
  user: TokenPayload,
  args: { identifier: string }
) {
  await connectDB();
  const userScope = buildUserScope(user);
  const idStr = (args.identifier || '').trim();

  const query: Record<string, unknown> = {
    ...userScope,
    $or: [
      { clientId: idStr },
      { name: { $regex: new RegExp(`^${idStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') } },
      { phone: idStr },
    ],
  };

  if (mongoose.Types.ObjectId.isValid(idStr)) {
    (query.$or as unknown[]).push({ _id: new mongoose.Types.ObjectId(idStr) });
  }

  const client = await Client.findOne(query)
    .populate('status', 'name color')
    .populate('createdBy', 'name email')
    .lean();

  if (!client) {
    return {
      success: false,
      message: `No client found matching '${args.identifier}'.`,
    };
  }

  const statusObj = client.status as unknown as { name?: string } | undefined;
  const workPrice = client.workPrice || 0;
  const advancePaid = client.advancePaid || 0;

  return {
    success: true,
    client: {
      clientId: client.clientId,
      name: client.name || 'Unnamed',
      phone: client.phone || '',
      email: client.email || '',
      district: client.district || '',
      location: client.location || '',
      dates: client.dates?.length ? client.dates : client.date ? [client.date] : [],
      requirements: client.requirements || [],
      packageDetails: client.packageDetails || '',
      workPrice,
      advancePaid,
      pendingBalance: Math.max(0, workPrice - advancePaid),
      paymentStatus: client.paymentStatus || 'unpaid',
      status: statusObj?.name || 'Unknown',
      deliverables: client.deliverables || [],
      installments: client.installments || [],
      crew: client.crew || [],
      notesCount: client.notes?.length || 0,
      createdAt: client.createdAt,
    },
  };
}

/**
 * Tool 4: Revenue and Financial Calculations
 */
export async function getRevenueAndFinancials(
  user: TokenPayload,
  args: { month?: string; year?: number }
) {
  await connectDB();
  const userScope = buildUserScope(user);

  // If a specific month is requested (e.g., "2026-11" or "11")
  let dateMatch: Record<string, unknown> = {};

  if (args.month) {
    const monthRegex = new RegExp(`^${args.month}`);
    dateMatch = {
      $or: [{ date: { $regex: monthRegex } }, { dates: { $elemMatch: { $regex: monthRegex } } }],
    };
  } else if (args.year) {
    const yearRegex = new RegExp(`^${args.year}`);
    dateMatch = {
      $or: [{ date: { $regex: yearRegex } }, { dates: { $elemMatch: { $regex: yearRegex } } }],
    };
  }

  const matchQuery = {
    isArchived: false,
    ...userScope,
    ...dateMatch,
  };

  const [agg, clientsWithBalance] = await Promise.all([
    Client.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: { $ifNull: ['$workPrice', 0] } },
          totalAdvance: { $sum: { $ifNull: ['$advancePaid', 0] } },
          count: { $sum: 1 },
        },
      },
    ]),
    Client.find({
      ...matchQuery,
      $expr: { $gt: [{ $ifNull: ['$workPrice', 0] }, { $ifNull: ['$advancePaid', 0] }] },
    })
      .select('clientId name workPrice advancePaid paymentStatus date')
      .limit(15)
      .lean(),
  ]);

  const totalRevenue = agg[0]?.totalRevenue || 0;
  const totalAdvance = agg[0]?.totalAdvance || 0;
  const count = agg[0]?.count || 0;
  const pendingPayments = Math.max(0, totalRevenue - totalAdvance);

  return {
    success: true,
    period: args.month ? `Month: ${args.month}` : args.year ? `Year: ${args.year}` : 'All-time (active clients)',
    totalBookingsCount: count,
    totalRevenue,
    totalAdvanceCollected: totalAdvance,
    pendingPayments,
    averageDealValue: count > 0 ? Math.round(totalRevenue / count) : 0,
    clientsWithOutstandingBalances: clientsWithBalance.map((c) => ({
      clientId: c.clientId,
      name: c.name || 'Unnamed',
      workPrice: c.workPrice || 0,
      advancePaid: c.advancePaid || 0,
      balance: Math.max(0, (c.workPrice || 0) - (c.advancePaid || 0)),
      paymentStatus: c.paymentStatus || 'unpaid',
      date: c.date || '',
    })),
  };
}

/**
 * Tool 5: Calendar and Shoot Schedule
 */
export async function getCalendarAndShoots(
  user: TokenPayload,
  args: {
    month?: string; // YYYY-MM
    date?: string; // YYYY-MM-DD
    upcomingOnly?: boolean;
    limit?: number;
  }
) {
  await connectDB();
  const userScope = buildUserScope(user);

  const clients = await Client.find({
    isArchived: false,
    ...userScope,
    $or: [
      { date: { $exists: true, $nin: ['', null] } },
      { 'dates.0': { $exists: true, $nin: ['', null] } },
    ],
  })
    .populate('status', 'name color')
    .lean();

  const todayStr = new Date().toISOString().split('T')[0];
  const shoots: Array<{
    clientId: string;
    name: string;
    phone: string;
    dates: string[];
    primaryDate: string;
    location: string;
    workPrice: number;
    advancePaid: number;
    paymentStatus: string;
    status: string;
    isUpcoming: boolean;
  }> = [];

  for (const c of clients) {
    const dates = new Set<string>();
    if (c.date && c.date.trim()) dates.add(c.date.trim());
    if (Array.isArray(c.dates)) {
      c.dates.forEach((d) => d && d.trim() && dates.add(d.trim()));
    }
    const dateList = Array.from(dates).sort();
    if (dateList.length === 0) continue;

    const isUpcoming = dateList.some((d) => d >= todayStr);

    if (args.upcomingOnly && !isUpcoming) continue;
    if (args.month && !dateList.some((d) => d.startsWith(args.month!))) continue;
    if (args.date && !dateList.includes(args.date)) continue;

    const statusObj = c.status as unknown as { name?: string } | undefined;

    shoots.push({
      clientId: c.clientId,
      name: c.name || 'Unnamed Client',
      phone: c.phone || '',
      dates: dateList,
      primaryDate: dateList[0],
      location: c.location || c.district || '',
      workPrice: c.workPrice || 0,
      advancePaid: c.advancePaid || 0,
      paymentStatus: c.paymentStatus || 'unpaid',
      status: statusObj?.name || 'Unknown',
      isUpcoming,
    });
  }

  // Sort shoots by date ascending
  shoots.sort((a, b) => a.primaryDate.localeCompare(b.primaryDate));

  const limit = Math.min(Math.max(args.limit || 20, 1), 50);

  return {
    success: true,
    totalShootsFound: shoots.length,
    shoots: shoots.slice(0, limit),
    note: `Reference date for 'upcoming': ${todayStr}`,
  };
}

/**
 * Tool 6: Packages List
 */
export async function getPackages(
  user: TokenPayload,
  _args: Record<string, unknown>
) {
  await connectDB();
  const packages = await Package.find()
    .select('title totalAmount tagline events deliverables whoWeAreTitle')
    .lean();

  return {
    success: true,
    packages: packages.map((p) => ({
      id: String(p._id),
      title: p.title,
      totalAmount: p.totalAmount,
      tagline: p.tagline,
      eventsCount: p.events?.length || 0,
      deliverables: p.deliverables || [],
    })),
  };
}
