import Navbar from '@/components/layout/Navbar';

export default function MainLayout({ children }) {
  return (
    <>
        <Navbar />
        <main className="grow w-full mx-auto px-6 py-8 overflow-y-auto">{children}</main>
    </>
  );
}