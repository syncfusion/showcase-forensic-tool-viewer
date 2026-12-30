import { DialogUtility } from '@syncfusion/ej2-popups';
import { ToastUtility } from '@syncfusion/ej2-notifications';

/** A finished export: a non-modal toast, so the page stays usable while it shows. */
export const showInfo = (title: string, message: string) =>
  ToastUtility.show({ title, content: message, position: { X: 'Right', Y: 'Bottom' }, timeOut: 5000, showCloseButton: true, cssClass: 'fv-info-toast' });

/** Replaces the WPF MessageBox-based DialogService with Syncfusion alert dialogs. */
export const showError = (title: string, message: string) =>
  DialogUtility.alert({ title, content: message, showCloseIcon: true, closeOnEscape: true, width: '420px', cssClass: 'fv-error-dialog' });
