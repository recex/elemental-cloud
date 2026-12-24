import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { buttonClass } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/Misc';

export default function NotFound() {
  return (
    <EmptyState icon={Compass} title="Página não encontrada" description="O endereço acessado não existe nesta plataforma."
      action={<Link to="/" className={buttonClass()}>Voltar ao painel</Link>} />
  );
}
