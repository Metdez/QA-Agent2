"use client";

type NavItem = { id: string; label: string };

type TutorialsNavProps = {
  items: NavItem[];
};

export const TutorialsNav: React.FC<TutorialsNavProps> = ({ items }) => {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;

    const top = el.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top, behavior: "smooth" });
  };

  return (
    <nav className="flex flex-wrap gap-2">
      {items.map((item) => (
        <a
          key={item.id}
          href={`#${item.id}`}
          onClick={(e) => handleClick(e, item.id)}
          className="rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-sm text-gray-600 transition-colors hover:border-[#0076BA] hover:bg-[#0076BA]/5 hover:text-[#0076BA]"
        >
          {item.label}
        </a>
      ))}
    </nav>
  );
};
