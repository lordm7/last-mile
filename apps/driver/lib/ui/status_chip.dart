import 'package:material_ui/material_ui.dart';

import '../data/models.dart';
import '../l10n/strings.dart';

/// Colour + icon per status, shared by the chip and the order card's accent.
({Color color, IconData icon}) statusStyle(OrderStatus s) => switch (s) {
      OrderStatus.CREATED => (color: const Color(0xFF64748B), icon: Icons.fiber_new_outlined),
      OrderStatus.ASSIGNED => (color: const Color(0xFF2563EB), icon: Icons.storefront_outlined),
      OrderStatus.PICKED_UP => (color: const Color(0xFF4F46E5), icon: Icons.local_shipping_outlined),
      OrderStatus.ARRIVED => (color: const Color(0xFF0D9488), icon: Icons.place_outlined),
      OrderStatus.AWAITING_CUSTOMER => (color: const Color(0xFFD97706), icon: Icons.phone_missed_outlined),
      OrderStatus.ADDRESS_PENDING => (color: const Color(0xFFEA580C), icon: Icons.edit_location_alt_outlined),
      OrderStatus.DELIVERED => (color: const Color(0xFF16A34A), icon: Icons.check_circle_outline),
      OrderStatus.RESCHEDULED => (color: const Color(0xFF9333EA), icon: Icons.event_repeat_outlined),
      OrderStatus.RETURNED => (color: const Color(0xFF78716C), icon: Icons.assignment_return_outlined),
      OrderStatus.CANCELLED => (color: const Color(0xFFDC2626), icon: Icons.cancel_outlined),
    };

class StatusChip extends StatelessWidget {
  const StatusChip(this.status, {super.key});
  final OrderStatus status;

  @override
  Widget build(BuildContext context) {
    final (:color, :icon) = statusStyle(status);
    final dark = Theme.of(context).brightness == Brightness.dark;
    final fg = dark ? Color.lerp(color, Colors.white, 0.35)! : color;
    return Container(
      padding: const EdgeInsetsDirectional.fromSTEB(8, 4, 10, 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: dark ? 0.22 : 0.12),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: fg),
          const SizedBox(width: 6),
          Text(
            AppStrings.of(context).status(status),
            style: TextStyle(color: fg, fontWeight: FontWeight.w600, fontSize: 13),
          ),
        ],
      ),
    );
  }
}
