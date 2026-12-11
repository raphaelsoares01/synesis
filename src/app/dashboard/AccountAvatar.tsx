import Image from "next/image";

export default function AccountAvatar({ name, url, size, className }: {
  name: string;
  url: string | null;
  size: number;
  className: string;
}) {
  const initial = Array.from(name.trim() || "?")[0].toLocaleUpperCase("pt-BR");
  return (
    <span className={className} aria-hidden="true">
      {url ? <Image unoptimized src={url} alt="" width={size} height={size} /> : initial}
    </span>
  );
}
