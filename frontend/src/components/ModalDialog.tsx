import React, { useEffect, useRef } from 'react';

interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  titleId: string;
  variant?: 'standard' | 'alert' | 'drawer';
  size?: 'sm' | 'md' | 'lg';
  describedBy?: string;
  children: React.ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  titleId,
  variant = 'standard',
  size = 'md',
  describedBy,
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };

    dialog.addEventListener('close', handleClose);

    // Fallback light-dismiss for Safari when closedby="any" is unsupported
    let cleanupLightDismiss: (() => void) | undefined;
    if (variant !== 'alert' && !('closedBy' in HTMLDialogElement.prototype)) {
      let pressedOutside = false;
      const isOutside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      const onPointerDown = (e: PointerEvent) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e: PointerEvent) => {
        if (pressedOutside && isOutside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupLightDismiss = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupLightDismiss?.();
    };
  }, [onClose, variant]);

  const desktopMaxW =
    variant === 'alert'
      ? 'sm:max-w-md'
      : size === 'lg'
      ? 'sm:max-w-2xl'
      : size === 'sm'
      ? 'sm:max-w-md'
      : 'sm:max-w-xl';

  const sizeClass =
    variant === 'drawer'
      ? 'cmd-drawer-dialog ml-auto mr-0 my-0 min-h-dvh max-h-dvh w-full sm:max-w-xl sm:rounded-l-xl border-l border-outline-variant overflow-y-auto shadow-[0_24px_64px_-16px_rgba(0,0,0,0.65)]'
      : `cmd-dialog-surface max-sm:mt-auto max-sm:mb-0 max-sm:mx-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-t-2xl max-sm:rounded-b-none max-sm:max-h-[92dvh] sm:m-auto sm:w-[calc(100%-2rem)] ${desktopMaxW} sm:max-h-[88dvh] sm:rounded-xl border border-t-2 ${
          variant === 'alert'
            ? 'border-fire/40 border-t-fire'
            : 'border-outline-variant border-t-primary'
        } overflow-y-auto shadow-[0_24px_64px_-16px_rgba(0,0,0,0.6)]`;

  return (
    <dialog
      ref={dialogRef}
      role={variant === 'alert' ? 'alertdialog' : undefined}
      closedby={variant === 'alert' ? 'closerequest' : 'any'}
      aria-labelledby={titleId}
      aria-describedby={describedBy}
      className={`bg-surface-container/95 backdrop-blur-xl text-on-surface p-0 ${sizeClass}`}
    >
      {variant !== 'drawer' && (
        <div
          aria-hidden="true"
          className="sm:hidden mx-auto mt-2.5 mb-0.5 h-1 w-10 rounded-full bg-outline-variant shrink-0"
        />
      )}
      {children}
    </dialog>
  );
}
