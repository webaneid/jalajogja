/** Kartu orang di susunan pengurus dan sejarah ketua. */
export function PersonCard({ name, photoUrl, position, highlight = false, heading, width = "w-[calc(50%-0.5rem)] lg:w-[calc(20%-0.8rem)]", children }: {
  name: string | null; photoUrl: string | null; position: string;
  highlight?: boolean; heading?: React.ReactNode; width?: string; children?: React.ReactNode;
}) {
  return (
    <li className={`flex ${width} flex-col border text-center ${highlight ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
      {heading && <div className="border-b border-border px-3 py-2">{heading}</div>}
      <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-muted text-4xl font-semibold text-muted-foreground">
        {photoUrl
          ? <img src={photoUrl} alt={name ?? ""} className="h-full w-full object-cover object-top" />
          : name?.charAt(0).toUpperCase() ?? "?"}
      </div>
      <div className="w-full min-w-0 p-3">
        <p className="font-semibold leading-snug">{name ?? "Ketua belum tercatat"}</p>
        {position && <p className={`mt-0.5 text-sm ${highlight ? "opacity-80" : "text-muted-foreground"}`}>{position}</p>}
        {children}
      </div>
    </li>
  );
}
