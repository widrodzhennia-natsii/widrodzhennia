import React, { useCallback, useState } from 'react';

export interface UseTapOrDragOptions {
  disabled?: boolean;
  onPlaceItem: (itemId: string, targetId: string | null) => void;
  onCancel?: () => void;
}

export function useTapOrDrag({
  disabled = false,
  onPlaceItem,
  onCancel,
}: UseTapOrDragOptions) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setDraggedId(null);
    onCancel?.();
  }, [onCancel]);

  const toggleSelect = useCallback(
    (itemId: string) => {
      if (disabled) return;
      setSelectedId((prev) => (prev === itemId ? null : itemId));
    },
    [disabled]
  );

  const getDraggableProps = useCallback(
    (itemId: string) => ({
      draggable: !disabled,
      tabIndex: disabled ? -1 : 0,
      'aria-pressed': selectedId === itemId,
      onDragStart: (e: React.DragEvent) => {
        if (disabled) return;
        setDraggedId(itemId);
        e.dataTransfer.setData('text/plain', itemId);
      },
      onClick: (e: React.MouseEvent) => {
        e.stopPropagation();
        toggleSelect(itemId);
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (disabled) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          toggleSelect(itemId);
        } else if (e.key === 'Escape' && selectedId) {
          e.preventDefault();
          clearSelection();
        }
      },
    }),
    [disabled, selectedId, toggleSelect, clearSelection]
  );

  const getDropZoneProps = useCallback(
    (targetId: string | null) => ({
      tabIndex: !disabled && selectedId ? 0 : -1,
      onDragOver: (e: React.DragEvent) => {
        if (!disabled) e.preventDefault();
      },
      onDrop: (e: React.DragEvent) => {
        if (disabled) return;
        e.preventDefault();
        const itemId = e.dataTransfer.getData('text/plain') || draggedId || selectedId;
        if (itemId) {
          onPlaceItem(itemId, targetId);
          setSelectedId(null);
          setDraggedId(null);
        }
      },
      onClick: () => {
        if (disabled || !selectedId) return;
        onPlaceItem(selectedId, targetId);
        setSelectedId(null);
        setDraggedId(null);
      },
      onKeyDown: (e: React.KeyboardEvent) => {
        if (disabled) return;
        if ((e.key === 'Enter' || e.key === ' ') && selectedId) {
          e.preventDefault();
          onPlaceItem(selectedId, targetId);
          setSelectedId(null);
          setDraggedId(null);
        } else if (e.key === 'Escape' && selectedId) {
          e.preventDefault();
          clearSelection();
        }
      },
    }),
    [disabled, draggedId, selectedId, onPlaceItem, clearSelection]
  );

  return {
    selectedId,
    draggedId,
    setSelectedId,
    setDraggedId,
    clearSelection,
    getDraggableProps,
    getDropZoneProps,
  };
}
