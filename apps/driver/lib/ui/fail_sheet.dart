import 'package:material_ui/material_ui.dart';

import '../data/models.dart';
import '../l10n/strings.dart';

typedef FailResult = ({FailureReason reason, String? note});

const _reasonIcons = {
  FailureReason.NOT_ANSWERING: Icons.phone_missed_outlined,
  FailureReason.DAMAGED: Icons.broken_image_outlined,
  FailureReason.WRONG_ADDRESS: Icons.wrong_location_outlined,
  FailureReason.REFUSED: Icons.do_not_disturb_on_outlined,
};

/// "Why wasn't it delivered?" — pick one of the 4 reasons (required) + optional note.
Future<FailResult?> showFailSheet(BuildContext context) => showModalBottomSheet<FailResult>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => const FailSheet(),
    );

class FailSheet extends StatefulWidget {
  const FailSheet({super.key});

  @override
  State<FailSheet> createState() => _FailSheetState();
}

class _FailSheetState extends State<FailSheet> {
  FailureReason? _reason;
  final _note = TextEditingController();

  @override
  void dispose() {
    _note.dispose();
    super.dispose();
  }

  void _submit() {
    final note = _note.text.trim();
    Navigator.of(context).pop<FailResult>((reason: _reason!, note: note.isEmpty ? null : note));
  }

  @override
  Widget build(BuildContext context) {
    final s = AppStrings.of(context);
    final scheme = Theme.of(context).colorScheme;
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(s.whyNot, style: Theme.of(context).textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w700)),
            const SizedBox(height: 16),
            for (final r in FailureReason.values)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: _ReasonTile(
                  key: Key('reason-${r.name}'),
                  icon: _reasonIcons[r]!,
                  label: s.reason(r),
                  selected: _reason == r,
                  onTap: () => setState(() => _reason = r),
                ),
              ),
            const SizedBox(height: 8),
            TextField(
              key: const Key('fail-note'),
              controller: _note,
              maxLength: 500,
              maxLines: 3,
              minLines: 2,
              decoration: InputDecoration(labelText: s.note, alignLabelWithHint: true),
            ),
            const SizedBox(height: 8),
            FilledButton(
              key: const Key('fail-submit'),
              onPressed: _reason == null ? null : _submit,
              style: FilledButton.styleFrom(backgroundColor: scheme.error, foregroundColor: scheme.onError),
              child: Text(s.submit),
            ),
            const SizedBox(height: 8),
            TextButton(onPressed: () => Navigator.of(context).pop(), child: Text(s.cancel)),
          ],
        ),
      ),
    );
  }
}

class _ReasonTile extends StatelessWidget {
  const _ReasonTile({super.key, required this.icon, required this.label, required this.selected, required this.onTap});

  final IconData icon;
  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Material(
      color: selected ? scheme.errorContainer : scheme.surfaceContainerHigh,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              Icon(icon, color: selected ? scheme.onErrorContainer : scheme.onSurfaceVariant),
              const SizedBox(width: 14),
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                    color: selected ? scheme.onErrorContainer : scheme.onSurface,
                  ),
                ),
              ),
              Icon(
                selected ? Icons.radio_button_checked : Icons.radio_button_off,
                color: selected ? scheme.error : scheme.outline,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
