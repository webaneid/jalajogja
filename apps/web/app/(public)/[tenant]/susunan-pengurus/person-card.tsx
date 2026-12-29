/** Kartu orang di susunan pengurus dan sejarah ketua. */
export function PersonCard({ name, photoUrl, position }: { name: string; photoUrl: string | null; position: string }) {
  return (
    <li className="flex w-[calc(50%-0.5rem)] flex-col border border-border bg-card text-center lg:w-[calc(20%-0.8rem)]">
      <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-muted text-4xl font-semibold text-muted-foreground">
        {photoUrl
          ? <img src={photoUrl} alt={name} className="h-full w-full object-cover object-top" />
          : name.charAt(0).toUpperCase()}
      </div>
      <div className="w-full min-w-0 p-3">
        <p className="font-semibold leading-snug">{name}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{position}</p>
      </div>
    </li>
  );
}
