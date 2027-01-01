import { resolveNavHref, type NavItem } from "@/lib/nav-menu";

export function NavLink({ item, className, onClick, children }: {
  item: NavItem;
  className?: string;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <a
      href={resolveNavHref(item)}
      target={item.external ? "_blank" : undefined}
      rel={item.external ? "noopener noreferrer" : undefined}
      onClick={onClick}
      className={className}
    >
      {children}
    </a>
  );
}
