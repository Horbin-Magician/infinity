const columns: Record<string, number> = { abyss_hive: 0, huaiyin_manor: 1, zero_express: 2 };

// Frame each poster independently while sharing one decoded triptych.
export function RealmArt({ id }: { id: string }) {
  const x = (columns[id] ?? 0) * 512;
  return (
    <svg aria-hidden="true" className="realm-art" viewBox={`${x + 3} 0 506 1024`} preserveAspectRatio="xMidYMid slice">
      <image href="/assets/art/realms.webp" width="1536" height="1024" />
    </svg>
  );
}
