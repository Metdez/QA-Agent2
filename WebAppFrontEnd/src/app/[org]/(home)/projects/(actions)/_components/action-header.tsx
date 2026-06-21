export default function ActionHeader({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div>
      <h1 className="text-lg">{title}</h1>
      <span className="text-muted-foreground text-lg font-normal">
        {description}
      </span>
    </div>
  );
}
