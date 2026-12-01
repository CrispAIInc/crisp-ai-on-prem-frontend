import { useState, useRef, useEffect, useLayoutEffect, useContext } from "react";
import { createPortal } from "react-dom";
import { MainContext } from '../../contexts/mainContext';
import MoreVertOutlinedIcon from '@mui/icons-material/MoreVertOutlined';

export default function ActionMenu({ actions, direction = 'auto', portal = false, onOpenChange }) {
  const { theme } = useContext(MainContext);
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [portalPosition, setPortalPosition] = useState(null);
  const ref = useRef(null);
  const menuRef = useRef(null);

  // close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
      setOpen(false);
      onOpenChange?.(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onOpenChange]);

  useLayoutEffect(() => {
    if (!open || !portal) return undefined;

    const updatePosition = () => {
      const triggerBounds = ref.current?.getBoundingClientRect();
      const menu = menuRef.current;
      if (!triggerBounds || !menu) return;

      const menuWidth = menu.offsetWidth;
      const menuHeight = menu.offsetHeight;
      const gap = 4;
      const margin = 8;
      const canAlignRight = triggerBounds.right + menuWidth <= window.innerWidth;
      const shouldAlignRight = direction === 'left' || (direction === 'auto' && canAlignRight);
      const preferredLeft = direction === 'right' || (direction === 'auto' && !shouldAlignRight)
        ? triggerBounds.left
        : triggerBounds.right - menuWidth;
      const left = Math.max(margin, Math.min(preferredLeft, window.innerWidth - menuWidth - margin));
      const spaceBelow = window.innerHeight - triggerBounds.bottom - gap;
      const preferredTop = spaceBelow >= menuHeight || spaceBelow >= triggerBounds.top
        ? triggerBounds.bottom + gap
        : triggerBounds.top - menuHeight - gap;
      const top = Math.max(margin, Math.min(preferredTop, window.innerHeight - menuHeight - margin));

      setPortalPosition({ left, top });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, portal, direction, actions.length]);

  const menu = open && (
    <div
      ref={menuRef}
      className={`${portal ? 'fixed' : 'absolute'} ${direction === 'right' ? 'left-0' : direction === 'left' ? 'right-0' : alignRight ? 'right-0' : 'left-0'} w-40 ${portal ? 'z-[1000]' : 'z-10 mt-1 top-full'} ${theme === 'light' ? 'bg-white' : 'bg-gray-800'} rounded-xl shadow-[0_8px_20px_rgba(0,0,0,0.12)]`}
      style={portal ? { ...portalPosition, visibility: portalPosition ? 'visible' : 'hidden' } : undefined}
    >
      {actions.map((action) => (
        <button
          key={action.label}
          onClick={(e) => {
            e.stopPropagation();
            action.onClick(e);
            setOpen(false);
            onOpenChange?.(false);
          }}
          className={`flex items-center w-full gap-2 px-3 py-2 ${theme === 'light' ? 'hover:bg-textColor-100/25' : 'hover:bg-light-hover-200/5 text-textColor-100'} hover:rounded-xl ${action.label === 'Delete' && '!text-red-500'} `}
        >
          {action.icon}
          {action.label}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div ref={ref} className="relative flex flex-col cursor-pointer rounded-full hover:bg-white/20" onClick={(e) => {
        e.stopPropagation();
        const triggerBounds = ref.current?.getBoundingClientRect();
        setAlignRight(Boolean(triggerBounds && triggerBounds.right + 160 <= window.innerWidth));
        setPortalPosition(null);
        const nextOpen = !open;
        setOpen(nextOpen);
        onOpenChange?.(nextOpen);
      }}>
        <MoreVertOutlinedIcon className="text-primary-300" />
        {!portal && menu}
      </div>
      {portal && menu && typeof document !== 'undefined' && createPortal(menu, document.body)}
    </>
  );
}
