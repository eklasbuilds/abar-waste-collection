import { initials } from "@/lib/format";

export function Avatar({ name, image, size = "size-10" }: { name: string; image?: string | null; size?: string }) {
  return (
    <span className={`grid ${size} shrink-0 place-items-center overflow-hidden rounded-full bg-hivis text-sm font-bold text-ink`}>
      {image ? (
        // Avatars come from Google, Cloudinary or the local dev server, already small
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
