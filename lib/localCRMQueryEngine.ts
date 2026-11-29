import { TokenPayload } from '@/lib/auth';
import {
  getBusinessSummary,
  queryClients,
  getClientDetails,
  getRevenueAndFinancials,
  getCalendarAndShoots,
} from './aiTools';

/**
 * Intelligent Human-Friendly CRM Response Engine.
 * Formats answers into simple, friendly, easy-to-read language designed
 * for studio owners and photographers.
 */
export async function generateLocalCRMResponse(
  user: TokenPayload,
  message: string
): Promise<string> {
  const lower = message.toLowerCase();

  // 1. Business summary / monthly overview
  if (
    lower.includes('summary') ||
    lower.includes('overview') ||
    lower.includes('how is business') ||
    lower.includes('metrics') ||
    lower.includes('performance')
  ) {
    const summary = await getBusinessSummary(user, {});
    const d = summary.data;

    let res = `### 📊 Your Business at a Glance\n\n`;
    res += `Here is a clear summary of how your photography business is doing right now:\n\n`;

    res += `• **Total Clients**: You currently have **${d.totalClients} active client(s)** in your CRM.\n`;
    res += `• **Total Booked Revenue**: **₹${d.totalRevenue.toLocaleString('en-IN')}** in contracted shoots.\n`;
    res += `• **Advance Payments Collected**: **₹${d.totalAdvanceCollected.toLocaleString('en-IN')}** received.\n`;
    res += `• **Pending Payments to Collect**: **₹${d.pendingPayments.toLocaleString('en-IN')}** remaining balance.\n\n`;

    if (d.statusBreakdown && d.statusBreakdown.length > 0) {
      // Filter only active stages with clients to avoid cluttering with 0s
      const activeStages = d.statusBreakdown.filter((s) => s.count > 0);
      if (activeStages.length > 0) {
        res += `### 🎯 Where Your Clients Are Right Now:\n\n`;
        for (const s of activeStages) {
          res += `• **${s.name}**: **${s.count} client${s.count > 1 ? 's' : ''}** (Total value: ₹${s.totalValue.toLocaleString('en-IN')})\n`;
        }
        res += `\n`;
      }
    }

    if (d.totalRevenue === 0) {
      res += `> 💡 **Quick Tip**: You haven't added work prices or advance amounts to some of your clients yet. Open any client in the **Leads** section and add package pricing to track your exact earnings!`;
    }

    return res;
  }

  // 2. Pending payments / Who owes money
  if (
    lower.includes('pending payment') ||
    lower.includes('who needs to pay') ||
    lower.includes('owe') ||
    lower.includes('outstanding') ||
    lower.includes('balance') ||
    lower.includes('haven\'t paid') ||
    lower.includes('not paid')
  ) {
    const financials = await getRevenueAndFinancials(user, {});
    const clients = financials.clientsWithOutstandingBalances || [];

    let res = `### 💰 Payment Status & Pending Balances\n\n`;

    if (clients.length === 0) {
      res += `Great news! You don't have any outstanding payments recorded right now. All your clients are either fully paid or haven't been assigned a balance yet.\n\n`;
      res += `Total pending amount to collect: **₹0**`;
    } else {
      res += `You have **${clients.length} client(s)** with pending payments totaling **₹${financials.pendingPayments.toLocaleString('en-IN')}**:\n\n`;
      for (const c of clients) {
        res += `• **${c.name}** (\`${c.clientId}\`): Needs to pay **₹${c.balance.toLocaleString('en-IN')}** (Total: ₹${c.workPrice.toLocaleString('en-IN')} | Advance paid: ₹${c.advancePaid.toLocaleString('en-IN')})\n`;
      }
    }
    return res;
  }

  // 3. Upcoming shoots / Calendar / December shoots
  if (
    lower.includes('upcoming') ||
    lower.includes('calendar') ||
    lower.includes('shoot') ||
    lower.includes('schedule') ||
    lower.includes('december') ||
    lower.includes('today') ||
    lower.includes('tomorrow')
  ) {
    const isDecember = lower.includes('december');
    const now = new Date();
    const currentYear = now.getFullYear();
    const monthFilter = isDecember ? `${currentYear}-12` : undefined;

    const calendar = await getCalendarAndShoots(user, {
      month: monthFilter,
      upcomingOnly: !isDecember,
    });

    const shoots = calendar.shoots || [];

    let res = isDecember
      ? `### 📅 December ${currentYear} Bookings\n\n`
      : `### 📅 Your Upcoming Shoots & Bookings\n\n`;

    if (shoots.length === 0) {
      res += isDecember
        ? `You don't have any shoots scheduled for December ${currentYear} yet.`
        : `You have no upcoming shoots scheduled in the calendar right now.`;
    } else {
      res += `Here are the booked shoot dates:\n\n`;
      for (const s of shoots) {
        const dateStr = s.dates.join(', ');
        const loc = s.location ? ` at ${s.location}` : '';
        res += `• **${s.name}** — Shoot on **${dateStr}**${loc} | Status: **${s.status}**\n`;
      }
    }
    return res;
  }

  // 4. District / Location queries (e.g. Malappuram, Kozhikode)
  const keralaDistricts = [
    'malappuram',
    'kozhikode',
    'ernakulam',
    'thrissur',
    'kannur',
    'palakkad',
    'kollam',
    'alappuzha',
    'kottayam',
    'wayanad',
    'kasaragod',
    'idukki',
    'pathanamthitta',
    'thiruvananthapuram',
  ];
  const matchedDistrict = keralaDistricts.find((d) => lower.includes(d));

  if (matchedDistrict || lower.includes('from') || lower.includes('location') || lower.includes('district')) {
    const queryResult = await queryClients(user, {
      district: matchedDistrict,
      search: matchedDistrict ? undefined : message,
    });
    const clients = queryResult.clients || [];
    const placeName = matchedDistrict ? matchedDistrict.toUpperCase() : 'your requested area';

    let res = `### 📍 Clients in ${placeName}\n\n`;
    if (clients.length === 0) {
      res += `No clients are currently registered in **${placeName}** in your CRM database.`;
    } else {
      res += `Found **${clients.length} client(s)** in ${placeName}:\n\n`;
      for (const c of clients) {
        const phone = c.phone && c.phone !== 'N/A' ? ` • Phone: ${c.phone}` : '';
        res += `• **${c.name}** (\`${c.clientId}\`)${phone} • Status: **${c.status}**\n`;
      }
    }
    return res;
  }

  // 5. Status query (e.g., "pending clients", "active clients", "new clients")
  if (lower.includes('status') || lower.includes('pending') || lower.includes('active') || lower.includes('new')) {
    let statusFilter = '';
    if (lower.includes('pending')) statusFilter = 'Pending';
    else if (lower.includes('active')) statusFilter = 'Active';
    else if (lower.includes('new')) statusFilter = 'New';

    const clientRes = await queryClients(user, {
      statusName: statusFilter || undefined,
    });
    const clients = clientRes.clients || [];

    let res = `### 👥 ${statusFilter || 'Client'} Status List\n\n`;
    if (clients.length === 0) {
      res += `You currently have 0 clients marked as **"${statusFilter}"**.`;
    } else {
      res += `Here are your **${clients.length} client(s)** in the **${statusFilter}** stage:\n\n`;
      for (const c of clients) {
        const date = c.dates?.length ? ` • Shoot: ${c.dates.join(', ')}` : '';
        const phone = c.phone && c.phone !== 'N/A' ? ` • Phone: ${c.phone}` : '';
        res += `• **${c.name}** (\`${c.clientId}\`)${phone}${date}\n`;
      }
    }
    return res;
  }

  // 6. Revenue queries
  if (lower.includes('revenue') || lower.includes('income') || lower.includes('sales') || lower.includes('money')) {
    const fin = await getRevenueAndFinancials(user, {});
    let res = `### 💵 Revenue & Income Overview\n\n`;
    res += `• **Total Booked Value**: **₹${fin.totalRevenue.toLocaleString('en-IN')}**\n`;
    res += `• **Total Advance Received**: **₹${fin.totalAdvanceCollected.toLocaleString('en-IN')}**\n`;
    res += `• **Pending to Collect**: **₹${fin.pendingPayments.toLocaleString('en-IN')}**\n`;
    res += `• **Average Deal Size**: **₹${fin.averageDealValue.toLocaleString('en-IN')}** across **${fin.totalBookingsCount} bookings**\n`;
    return res;
  }

  // Fallback: Friendly general overview
  const generalSearch = await queryClients(user, { limit: 5 });
  const clients = generalSearch.clients || [];

  let res = `Here is what I found in your studio database:\n\n`;
  if (clients.length > 0) {
    res += `Here are your most recent active clients:\n\n`;
    for (const c of clients) {
      const phone = c.phone && c.phone !== 'N/A' ? ` • Phone: ${c.phone}` : '';
      const date = c.dates?.length ? ` • Date: ${c.dates.join(', ')}` : '';
      res += `• **${c.name}** (\`${c.clientId}\`)${phone} • Status: **${c.status}**${date}\n`;
    }
    res += `\n💬 *You can ask me questions in plain English, like:*\n`;
    res += `- *"Who needs to pay me?"*\n`;
    res += `- *"Show my December clients"*\n`;
    res += `- *"How many active clients do I have?"*\n`;
  } else {
    res += `I couldn't find any specific records matching "${message}". Try asking for a business summary or pending payments!`;
  }
  return res;
}
