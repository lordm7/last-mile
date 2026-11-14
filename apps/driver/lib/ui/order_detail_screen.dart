import 'package:material_ui/material_ui.dart';

import '../data/models.dart';
import '../l10n/strings.dart';
import '../state/orders_controller.dart';
import 'common.dart';
import 'fail_sheet.dart';
import 'status_chip.dart';

class OrderDetailScreen extends StatelessWidget {
  const OrderDetailScreen({super.key, required this.orders, required this.initial, this.launch = defaultLaunch});

  final OrdersController orders;

  /// Shown until/unless the controller has a fresher copy (live updates).
  final Order initial;
  final Launcher launch;

  Future<void> _run(BuildContext context, Order o, DriverAction action, {FailureReason? reason, String? note}) async {
    final messenger = ScaffoldMessenger.of(context);
    final s = AppStrings.of(context);
    final err = await orders.act(o, action, reason: reason, note: note);
    if (err != null) {
      messenger
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(errorText(s, orders.errorDetail ?? err))));
    }
  }

  Future<void> _fail(BuildContext context, Order o) async {
    final res = await showFailSheet(context);
    if (res == null || !context.mounted) return;
    await _run(context, o, DriverAction.fail, reason: res.reason, note: res.note);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: orders,
      builder: (context, _) {
        final o = orders.byId(initial.id) ?? initial;
        final s = AppStrings.of(context);
        final busy = orders.isBusy(o.id);
        return Scaffold(
          appBar: AppBar(title: Text(o.code)),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            children: [
              Align(alignment: AlignmentDirectional.centerStart, child: StatusChip(o.status)),
              const SizedBox(height: 16),
              _Section(
                icon: Icons.person_outline,
                title: s.customer,
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(o.customerName, style: Theme.of(context).textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w700)),
                          const SizedBox(height: 2),
                          LtrText(o.customerPhone, style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                        ],
                      ),
                    ),
                    FilledButton.tonalIcon(
                      key: const Key('call-button'),
                      style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
                      onPressed: () => openExternal(context, launch, telUri(o.customerPhone)),
                      icon: const Icon(Icons.call),
                      label: Text(s.call),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 12),
              _Section(
                icon: Icons.location_on_outlined,
                title: s.address,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(o.address, style: Theme.of(context).textTheme.bodyLarge),
                    if (o.hasCoords) ...[
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        key: const Key('map-button'),
                        style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                        onPressed: () => openExternal(context, launch, osmUri(o)),
                        icon: const Icon(Icons.map_outlined),
                        label: Text(s.openMap),
                      ),
                    ],
                  ],
                ),
              ),
              const SizedBox(height: 20),
              if (o.failureReason != null && o.status.isActiveForDriver) ...[
                _Info(icon: Icons.history, text: s.lastReason(o.failureReason!)),
                const SizedBox(height: 12),
              ],
              ..._actions(context, s, o, busy),
            ],
          ),
        );
      },
    );
  }

  List<Widget> _actions(BuildContext context, AppStrings s, Order o, bool busy) {
    Widget spinnerOr(Widget child) =>
        busy ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2.5)) : child;

    switch (o.status) {
      case OrderStatus.ASSIGNED:
        return [
          FilledButton.icon(
            key: const Key('action-pickup'),
            onPressed: busy ? null : () => _run(context, o, DriverAction.pickup),
            icon: const Icon(Icons.inventory_2_outlined),
            label: spinnerOr(Text(s.pickedUp)),
          ),
        ];
      case OrderStatus.PICKED_UP:
        return [
          FilledButton.icon(
            key: const Key('action-arrive'),
            onPressed: busy ? null : () => _run(context, o, DriverAction.arrive),
            icon: const Icon(Icons.flag_outlined),
            label: spinnerOr(Text(s.arrived)),
          ),
        ];
      case OrderStatus.ARRIVED:
      case OrderStatus.AWAITING_CUSTOMER:
        final scheme = Theme.of(context).colorScheme;
        return [
          if (o.status == OrderStatus.AWAITING_CUSTOMER) ...[
            _Info(icon: Icons.notifications_active_outlined, text: s.awaitingInfo),
            const SizedBox(height: 12),
          ],
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    s.tookIt,
                    textAlign: TextAlign.center,
                    style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700),
                  ),
                  const SizedBox(height: 16),
                  Row(
                    children: [
                      Expanded(
                        child: FilledButton.icon(
                          key: const Key('action-yes'),
                          style: FilledButton.styleFrom(backgroundColor: const Color(0xFF16A34A), foregroundColor: Colors.white),
                          onPressed: busy ? null : () => _run(context, o, DriverAction.deliver),
                          icon: const Icon(Icons.check_rounded),
                          label: spinnerOr(Text(s.yes)),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: OutlinedButton.icon(
                          key: const Key('action-no'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: scheme.error,
                            side: BorderSide(color: scheme.error),
                          ),
                          onPressed: busy ? null : () => _fail(context, o),
                          icon: const Icon(Icons.close_rounded),
                          label: Text(s.no),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ];
      case OrderStatus.ADDRESS_PENDING:
        return [_Info(icon: Icons.edit_location_alt_outlined, text: s.addressPendingInfo)];
      case OrderStatus.CREATED:
        return const [];
      case OrderStatus.DELIVERED:
      case OrderStatus.RESCHEDULED:
      case OrderStatus.RETURNED:
      case OrderStatus.CANCELLED:
        return [_Info(icon: Icons.task_alt, text: s.finishedInfo)];
    }
  }
}

class _Section extends StatelessWidget {
  const _Section({required this.icon, required this.title, required this.child});
  final IconData icon;
  final String title;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(children: [
              Icon(icon, size: 18, color: scheme.primary),
              const SizedBox(width: 8),
              Text(title, style: TextStyle(color: scheme.primary, fontWeight: FontWeight.w600)),
            ]),
            const SizedBox(height: 10),
            child,
          ],
        ),
      ),
    );
  }
}

class _Info extends StatelessWidget {
  const _Info({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(color: scheme.secondaryContainer, borderRadius: BorderRadius.circular(12)),
      child: Row(children: [
        Icon(icon, color: scheme.onSecondaryContainer),
        const SizedBox(width: 12),
        Expanded(child: Text(text, style: TextStyle(color: scheme.onSecondaryContainer))),
      ]),
    );
  }
}
