import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDB } from '@/lib/db';
import Client from '@/models/Client';
import Status from '@/models/Status';
import Activity from '@/models/Activity';
import { requireAuth } from '@/lib/apiMiddleware';
import { isValidObjectId, handleApiError } from '@/lib/apiError';
import { invalidateCache } from '@/lib/serverCache';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireAuth(request);
  if (error) return error;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const client = await Client.findById(id)
      .populate('status', 'name color whatsappMessage')
      .populate('createdBy', 'name email')
      .populate('assignedTo', 'name email')
      .populate('notes.createdBy', 'name')
      .lean();

    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });
    return NextResponse.json({ data: client });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to fetch client');
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const body = await request.json();
    const {
      name,
      phone,
      date,
      dates,
      district,
      location,
      requirements,
      packageDetails,
      statusId,
      assignedTo,
      isArchived,
      workPrice,
      advancePaid,
      paymentStatus,
      deliverables,
      installments,
      crew,
    } = body;

    const client = await Client.findById(id);
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

    if (name !== undefined) client.name = typeof name === 'string' ? name.trim() : name;
    if (phone !== undefined) client.phone = typeof phone === 'string' ? phone.trim() : phone;
    if (date !== undefined) client.date = date;
    if (dates !== undefined) client.dates = dates;
    if (district !== undefined) client.district = district;
    if (location !== undefined) client.location = location;
    if (requirements !== undefined) client.requirements = requirements;
    if (packageDetails !== undefined) client.packageDetails = packageDetails;
    if (assignedTo !== undefined) client.assignedTo = assignedTo;
    if (crew !== undefined) client.crew = crew;
    if (isArchived !== undefined) client.isArchived = isArchived;
    if (workPrice !== undefined) client.workPrice = Number(workPrice) || 0;
    if (advancePaid !== undefined) client.advancePaid = Number(advancePaid) || 0;
    if (paymentStatus !== undefined) client.paymentStatus = paymentStatus;
    if (deliverables !== undefined) client.deliverables = deliverables;

    if (installments !== undefined) {
      client.installments = installments;
      const totalPaid = installments.reduce(
        (sum: number, inst: { status?: string; paidAmount?: number; amount?: number }) => {
          return (
            sum +
            (inst.status === 'paid'
              ? Number(inst.paidAmount) || Number(inst.amount) || 0
              : Number(inst.paidAmount) || 0)
          );
        },
        0
      );
      if (totalPaid > 0 && advancePaid === undefined) {
        client.advancePaid = totalPaid;
      }
      const price = client.workPrice || 0;
      if (price > 0 && totalPaid >= price) {
        client.paymentStatus = 'fully-paid';
      } else if (totalPaid > 0) {
        client.paymentStatus = 'partially-paid';
      }
    }

    if (statusId && isValidObjectId(statusId) && statusId !== client.status.toString()) {
      const newStatus = await Status.findById(statusId);
      if (newStatus) {
        client.status = newStatus._id as mongoose.Types.ObjectId;
        client.statusHistory.push({
          status: newStatus._id.toString(),
          statusName: newStatus.name,
          changedBy: new mongoose.Types.ObjectId(user!.userId),
          changedAt: new Date(),
        });
        await Activity.create({
          clientId: client._id,
          userId: user!.userId,
          action: 'status_changed',
          description: `Status changed to "${newStatus.name}"`,
        });
      }
    }

    await client.save();
    invalidateCache();
    const updated = await Client.findById(id)
      .populate('status', 'name color whatsappMessage')
      .populate('createdBy', 'name')
      .populate('assignedTo', 'name')
      .lean();

    return NextResponse.json({ data: updated });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to update client');
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error, user } = await requireAuth(request);
  if (error) return error;

  const { id } = await params;
  if (!isValidObjectId(id)) {
    return NextResponse.json({ error: 'Invalid client ID format' }, { status: 400 });
  }

  try {
    await connectDB();
    const { searchParams } = new URL(request.url);
    const permanent = searchParams.get('permanent') === 'true';

    // Security: Permanent deletion permanently deletes records and requires Admin privileges
    if (permanent) {
      if (user?.role !== 'admin') {
        return NextResponse.json(
          { error: 'Forbidden: Only administrators can permanently delete clients' },
          { status: 403 }
        );
      }

      const client = await Client.findByIdAndDelete(id);
      if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

      await Activity.create({
        clientId: client._id,
        userId: user!.userId,
        action: 'client_deleted',
        description: `Client "${client.name || 'Client'}" permanently deleted`,
      });

      invalidateCache();

      return NextResponse.json({ message: 'Client permanently deleted successfully' });
    }

    // Soft-archive for standard staff and producers
    const client = await Client.findByIdAndUpdate(id, { isArchived: true }, { new: true });
    if (!client) return NextResponse.json({ error: 'Client not found' }, { status: 404 });

    await Activity.create({
      clientId: client._id,
      userId: user!.userId,
      action: 'client_archived',
      description: 'Client archived',
    });

    invalidateCache();

    return NextResponse.json({ message: 'Client archived successfully' });
  } catch (err: unknown) {
    return handleApiError(err, 'Failed to delete client');
  }
}
