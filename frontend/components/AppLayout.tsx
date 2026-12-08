import { ReactNode } from 'react';
import Sidebar from './Sidebar';
import { useAuth } from './AuthProvider';
import { Loader2 } from 'lucide-react';

interface Props { children: ReactNode; }

export default function AppLayout({ children }: Props) {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-red-500" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
