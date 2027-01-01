// Daftar tautan footer: tiap kelompok (induk + anak) satu blok, anak menjorok. Dirender di dalam grid/flex footer.
import { buildNavTree, type NavMenu, type NavNode } from "@/lib/nav-menu";
import { NavLink } from "./nav-link";
import { cn } from "@/lib/utils";

export function FooterNavList({ items, linkClassName }: { items: NavMenu; linkClassName: string }) {
  return <>{buildNavTree(items).map((node) => <Group key={node.id} node={node} linkClassName={linkClassName} />)}</>;
}

function Group({ node, linkClassName }: { node: NavNode; linkClassName: string }) {
  return (
    <div className="space-y-2">
      {node.href
        ? <NavLink item={node} className={cn(linkClassName, "block")}>{node.label}</NavLink>
        : <span className={cn(linkClassName, "block")}>{node.label}</span>}
      {node.children.length > 0 && (
        <div className="space-y-2 pl-3">
          {node.children.map((child) => <Group key={child.id} node={child} linkClassName={linkClassName} />)}
        </div>
      )}
    </div>
  );
}
