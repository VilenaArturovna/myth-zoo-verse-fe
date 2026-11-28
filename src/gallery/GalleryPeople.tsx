export function GalleryPeople({ author, reviewer }: { author: string | null; reviewer: string | null }) {
  return <div className="gallery-people">{author && <p><span>Автор</span> @{author}</p>}{reviewer && <p><span>Проверил</span> @{reviewer}</p>}</div>;
}
