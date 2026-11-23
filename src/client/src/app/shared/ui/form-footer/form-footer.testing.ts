/**
 * For tests: the "Discard changes?" confirm dialog of a form footer under `root`, when it shows. Only the footer's
 * dialog matches, never another confirm dialog (Archive customer, Delete item).
 */
export function discardDialog(root: ParentNode): HTMLElement | null {
  return root.querySelector<HTMLElement>('app-form-footer app-confirm-dialog [role="alertdialog"]');
}
