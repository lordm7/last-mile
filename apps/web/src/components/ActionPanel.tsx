'use client';

import type { Tracking } from '@/lib/api';
import { AddressForm } from './AddressForm';
import { RescheduleForm } from './RescheduleForm';

/** The one thing the customer can do right now, if anything. */
export function ActionPanel({ token, data, onDone }: { token: string; data: Tracking; onDone: () => void }) {
  if (data.status === 'RESCHEDULED' && !data.scheduledFor) return <RescheduleForm token={token} onDone={onDone} />;
  if (data.status === 'ADDRESS_PENDING' && data.addressDeadline) {
    return (
      <AddressForm
        token={token}
        deadline={data.addressDeadline}
        initial={{ address: data.address, lat: data.lat, lng: data.lng }}
        onDone={onDone}
      />
    );
  }
  if (data.status === 'AWAITING_CUSTOMER') {
    return (
      <div className="action">
        <h2>Your driver is at the door</h2>
        <p>They tried to reach you. Please answer your phone so they can hand over your order.</p>
      </div>
    );
  }
  return null;
}
