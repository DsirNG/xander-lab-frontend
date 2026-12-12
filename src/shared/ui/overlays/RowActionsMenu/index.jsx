import React, {
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MoreHorizontal } from "lucide-react";
import Button from "@shared/ui/primitives/Button";

const SIZE_CLASSES = {
    sm: "xs",
    md: "sm",
    lg: "md",
};

const VIEWPORT_GAP = 8;

const POPOVER_SPRING = {
    type: "spring",
    stiffness: 520,
    damping: 36,
    mass: 0.7,
};

/**
 * 列表行操作菜单：单个图标按钮触发，点击外部 / Esc 关闭，
 * 带视口边界自适应与微弹层入场 / 退场动画。
 */
const RowActionsMenu = ({
    actions = [],
    size = "md",
    align = "right",
    ariaLabel,
}) => {
    const [open, setOpen] = useState(false);
    const anchorRef = useRef(null);
    const menuRef = useRef(null);
    const [position, setPosition] = useState(null);
    const reduceMotion = useReducedMotion();
    const skipMotion =
        Boolean(reduceMotion) || import.meta.env.MODE === "test";

    const layoutMenu = useCallback(() => {
        const anchor = anchorRef.current;
        const menu = menuRef.current;
        if (!anchor || !menu) return;

        const anchorRect = anchor.getBoundingClientRect();
        const menuWidth = menu.offsetWidth;
        const menuHeight = menu.offsetHeight;
        const viewportWidth = window.innerWidth;
        const viewportHeight = window.innerHeight;

        const spaceBelow = viewportHeight - anchorRect.bottom;
        const spaceAbove = anchorRect.top;
        const placeAbove = menuHeight > spaceBelow && spaceAbove > spaceBelow;

        const maxWidth = Math.min(menuWidth, viewportWidth - VIEWPORT_GAP * 2);

        let left =
            align === "left" ? anchorRect.left : anchorRect.right - maxWidth;
        left = Math.min(
            Math.max(left, VIEWPORT_GAP),
            viewportWidth - VIEWPORT_GAP - maxWidth,
        );

        let top = placeAbove
            ? anchorRect.top - menuHeight - 4
            : anchorRect.bottom + 4;
        top = placeAbove
            ? Math.max(top, VIEWPORT_GAP)
            : Math.min(top, viewportHeight - menuHeight - VIEWPORT_GAP);

        setPosition({ top, left, width: maxWidth, placeAbove });
    }, [align]);

    useEffect(() => {
        if (!open) {
            setPosition(null);
            return undefined;
        }

        const handleMouseDown = (event) => {
            const anchor = anchorRef.current;
            const menu = menuRef.current;
            if (anchor?.contains(event.target) || menu?.contains(event.target))
                return;
            setOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === "Escape") setOpen(false);
        };
        const reposition = () => layoutMenu();

        window.addEventListener("resize", reposition);
        window.addEventListener("scroll", reposition, true);
        document.addEventListener("mousedown", handleMouseDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            window.removeEventListener("resize", reposition);
            window.removeEventListener("scroll", reposition, true);
            document.removeEventListener("mousedown", handleMouseDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open, layoutMenu]);

    useLayoutEffect(() => {
        if (open) layoutMenu();
    }, [open, layoutMenu]);

    const handleItemClick = (item) => {
        setOpen(false);
        item.onClick?.();
    };

    const renderMenuItems = () =>
        actions.map((item) => {
            const Icon = item.icon;
            return (
                <Button
                    key={item.key}
                    role="menuitem"
                    disabled={item.disabled || item.loading}
                    loading={item.loading}
                    icon={Icon}
                    variant={item.danger ? "dangerOutline" : "ghost"}
                    size="sm"
                    onClick={() => handleItemClick(item)}
                    className={`h-auto w-full justify-start rounded-menu-item border-0 px-3 py-2 text-left truncate transition-colors ${
                        item.danger
                            ? "bg-transparent text-danger hover:bg-danger-soft hover:text-danger-fg"
                            : "text-ink-secondary hover:bg-surface-hover hover:text-ink"
                    }`}
                >
                    {item.loading && item.loadingLabel
                        ? item.loadingLabel
                        : item.label}
                </Button>
            );
        });

    const menuStyle = position
        ? {
              top: position.top,
              left: position.left,
              width: position.width,
              transformOrigin: `${align === "left" ? "left" : "right"} ${
                  position.placeAbove ? "bottom" : "top"
              }`,
          }
        : undefined;

    const menuCls = `spatial-glass-card fixed z-[var(--z-popover,1100)] max-h-[70vh] w-44 overflow-y-auto overflow-x-hidden rounded-menu p-1 ${
        position ? "" : "invisible"
    }`;

    return (
        <>
            <div className="relative" ref={anchorRef}>
                <Button
                    onClick={() => setOpen((current) => !current)}
                    aria-haspopup="menu"
                    aria-expanded={open}
                    aria-label={ariaLabel}
                    variant="ghost"
                    size={SIZE_CLASSES[size] || "sm"}
                    icon={MoreHorizontal}
                    className="rounded-full text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink"
                />
            </div>

            {typeof document !== "undefined"
                ? createPortal(
                      skipMotion ? (
                          open ? (
                              <div
                                  ref={menuRef}
                                  role="menu"
                                  style={menuStyle}
                                  className={menuCls}
                              >
                                  {renderMenuItems()}
                              </div>
                          ) : null
                      ) : (
                          <AnimatePresence>
                              {open ? (
                                  <motion.div
                                      key="row-actions-menu"
                                      ref={menuRef}
                                      role="menu"
                                      style={menuStyle}
                                      initial={{
                                          opacity: 0,
                                          scale: 0.94,
                                          y: position?.placeAbove ? 4 : -4,
                                      }}
                                      animate={{ opacity: 1, scale: 1, y: 0 }}
                                      exit={{
                                          opacity: 0,
                                          scale: 0.96,
                                          transition: { duration: 0.12 },
                                      }}
                                      transition={POPOVER_SPRING}
                                      className={menuCls}
                                  >
                                      {renderMenuItems()}
                                  </motion.div>
                              ) : null}
                          </AnimatePresence>
                      ),
                      document.body,
                  )
                : null}
        </>
    );
};

export default RowActionsMenu;
