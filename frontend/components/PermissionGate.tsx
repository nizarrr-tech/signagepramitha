import { ReactNode } from 'react';
import { useAuth } from './AuthProvider';

interface Props {
  perm:     string;
  fallback?: ReactNode;
  children: ReactNode;
}

export default function PermissionGate({ perm, fallback = null, children }: Props) {
  const { hasPermission } = useAuth();
  return hasPermission(perm) ? <>{children}</> : <>{fallback}</>;
}
