import Image from "next/image";

// Photo when there is one (Google account), otherwise the first letter of the name.
export function Avatar({ name, photo, size }: { name: string; photo: string | null; size: number }) {
  const style = { width: size, height: size };
  if (photo) {
    return <Image src={photo} alt="" width={size} height={size} unoptimized style={style} className="shrink-0 rounded-full object-cover" />;
  }
  return (
    <span
      aria-hidden
      style={{ ...style, fontSize: size / 2.5 }}
      className="flex shrink-0 items-center justify-center rounded-full bg-plate-blue/15 font-bold text-plate-blue uppercase"
    >
      {name.trim().charAt(0) || "?"}
    </span>
  );
}
