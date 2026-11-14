import 'dart:async';

import 'package:material_ui/material_ui.dart';

import '../data/models.dart';
import '../l10n/strings.dart';
import '../state/locale_controller.dart';
import '../state/orders_controller.dart';
import '../state/session.dart';
import 'common.dart';
import 'order_detail_screen.dart';
import 'status_chip.dart';

class OrdersScreen extends StatefulWidget {
  const OrdersScreen({
    super.key,
    required this.session,
    required this.orders,
    required this.locale,
    this.launch = defaultLaunch,
  });

  final SessionController session;
  final OrdersController orders;
  final LocaleController locale;
  final Launcher launch;

  @override
  State<OrdersScreen> createState() => _OrdersScreenState();
}

class _OrdersScreenState extends State<OrdersScreen> {
  StreamSubscription<Order>? _promptSub;

  @override
  void initState() {
    super.initState();
    _promptSub = widget.orders.callPrompts.listen(_showCallPrompt);
  }

  @override
  void dispose() {
    _promptSub?.cancel();
    super.dispose();
  }

  /// Uses the pushed payload (not the list), so it works even if the order left the list.
  void _showCallPrompt(Order o) {
    if (!mounted) return;
    showDialog<void>(
      context: context,
      useRootNavigator: true,
      builder: (ctx) {
        final s = AppStrings.of(ctx);
        return AlertDialog(
          icon: const Icon(Icons.phone_in_talk_rounded, size: 36),
          title: Text(s.callNowTitle),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(s.callNowBody(o.code, o.customerName), textAlign: TextAlign.center),
              const SizedBox(height: 8),
              LtrText(o.customerPhone, style: const TextStyle(fontWeight: FontWeight.w600)),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.of(ctx).pop(), child: Text(s.later)),
            FilledButton.icon(
              key: const Key('prompt-call'),
              style: FilledButton.styleFrom(minimumSize: const Size(0, 44)),
              onPressed: () {
                Navigator.of(ctx).pop();
                openExternal(context, widget.launch, telUri(o.customerPhone));
              },
              icon: const Icon(Icons.call),
              label: Text(AppStrings.of(ctx).call),
            ),
          ],
        );
      },
    );
  }

  void _open(Order o) => Navigator.of(context).push(MaterialPageRoute<void>(
        builder: (_) => OrderDetailScreen(orders: widget.orders, initial: o, launch: widget.launch),
      ));

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final name = widget.session.user?.name;
    return DefaultTabController(
      length: 2,
      child: ListenableBuilder(
        listenable: widget.orders,
        builder: (context, _) {
          final c = widget.orders;
          final active = c.active;
          final done = c.done;
          return Scaffold(
            appBar: AppBar(
              title: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(s.todaysOrders),
                  if (name != null)
                    Text(s.hello(name),
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                ],
              ),
              toolbarHeight: 72,
              actions: [
                LanguageToggle(locale: widget.locale),
                IconButton(
                  key: const Key('logout'),
                  tooltip: s.signOut,
                  onPressed: () => widget.session.logout(),
                  icon: const Icon(Icons.logout),
                ),
                const SizedBox(width: 4),
              ],
              bottom: TabBar(
                tabs: [
                  Tab(key: const Key('tab-active'), child: _TabLabel(s.active, active.length)),
                  Tab(key: const Key('tab-done'), child: _TabLabel(s.done, done.length)),
                ],
              ),
            ),
            body: Column(
              children: [
                if (c.loading) const LinearProgressIndicator(minHeight: 2),
                if (c.errorDetail != null) _ErrorBar(message: errorText(s, c.errorDetail!), onRetry: c.refresh, onClose: c.clearError),
                Expanded(
                  child: TabBarView(
                    children: [
                      _OrderList(
                        orders: active,
                        onRefresh: c.refresh,
                        onTap: _open,
                        empty: _Empty(icon: Icons.inbox_outlined, title: s.noActive, subtitle: s.noActiveHint),
                      ),
                      _OrderList(
                        orders: done,
                        onRefresh: c.refresh,
                        onTap: _open,
                        empty: _Empty(icon: Icons.task_alt, title: s.noDone),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _TabLabel extends StatelessWidget {
  const _TabLabel(this.text, this.count);
  final String text;
  final int count;

  @override
  Widget build(BuildContext context) => Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(text),
          const SizedBox(width: 8),
          Badge(
            label: Text('$count'),
            backgroundColor: Theme.of(context).colorScheme.secondaryContainer,
            textColor: Theme.of(context).colorScheme.onSecondaryContainer,
          ),
        ],
      );
}

class _OrderList extends StatelessWidget {
  const _OrderList({required this.orders, required this.onRefresh, required this.onTap, required this.empty});

  final List<Order> orders;
  final Future<void> Function() onRefresh;
  final void Function(Order) onTap;
  final Widget empty;

  @override
  Widget build(BuildContext context) => RefreshIndicator(
        onRefresh: onRefresh,
        child: orders.isEmpty
            ? ListView(physics: const AlwaysScrollableScrollPhysics(), children: [const SizedBox(height: 80), empty])
            : ListView.separated(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                itemCount: orders.length,
                separatorBuilder: (_, _) => const SizedBox(height: 12),
                itemBuilder: (_, i) => _OrderCard(order: orders[i], onTap: () => onTap(orders[i])),
              ),
      );
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.onTap});
  final Order order;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final accent = statusStyle(order.status).color;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        key: Key('order-${order.id}'),
        onTap: onTap,
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(width: 5, color: accent),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(14, 14, 14, 14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(order.code,
                                style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w800, letterSpacing: 0.3)),
                          ),
                          StatusChip(order.status),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(children: [
                        Icon(Icons.person_outline, size: 18, color: scheme.onSurfaceVariant),
                        const SizedBox(width: 6),
                        Expanded(child: Text(order.customerName, style: theme.textTheme.bodyLarge)),
                      ]),
                      const SizedBox(height: 4),
                      Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Icon(Icons.location_on_outlined, size: 18, color: scheme.onSurfaceVariant),
                        const SizedBox(width: 6),
                        Expanded(
                          child: Text(order.address,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.bodyMedium?.copyWith(color: scheme.onSurfaceVariant)),
                        ),
                      ]),
                    ],
                  ),
                ),
              ),
              Padding(
                padding: const EdgeInsetsDirectional.only(end: 8),
                child: Icon(Icons.chevron_right, color: scheme.outline, textDirection: Directionality.of(context)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Empty extends StatelessWidget {
  const _Empty({required this.icon, required this.title, this.subtitle});
  final IconData icon;
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      children: [
        Icon(icon, size: 64, color: theme.colorScheme.outline),
        const SizedBox(height: 12),
        Text(title, style: theme.textTheme.titleMedium),
        if (subtitle != null) ...[
          const SizedBox(height: 4),
          Text(subtitle!, style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurfaceVariant)),
        ],
      ],
    );
  }
}

class _ErrorBar extends StatelessWidget {
  const _ErrorBar({required this.message, required this.onRetry, required this.onClose});
  final String message;
  final VoidCallback onRetry;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: scheme.errorContainer,
      child: Padding(
        padding: const EdgeInsetsDirectional.fromSTEB(16, 4, 4, 4),
        child: Row(children: [
          Icon(Icons.error_outline, color: scheme.onErrorContainer),
          const SizedBox(width: 12),
          Expanded(child: Text(message, maxLines: 2, overflow: TextOverflow.ellipsis, style: TextStyle(color: scheme.onErrorContainer))),
          TextButton(onPressed: onRetry, child: Text(s.retry)),
          IconButton(onPressed: onClose, icon: Icon(Icons.close, color: scheme.onErrorContainer)),
        ]),
      ),
    );
  }
}
