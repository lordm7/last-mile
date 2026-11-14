import Link from 'next/link';

export default function Home() {
  return (
    <main className="track">
      <h1 className="track-title">Last Mile</h1>
      <p>Customers open their tracking page from the WhatsApp or SMS link we send them.</p>
      <p><Link href="/admin">Open the operations dashboard</Link></p>
    </main>
  );
}
