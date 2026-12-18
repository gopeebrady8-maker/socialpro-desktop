import type { Brand } from '@shared/types';
import { useLogoUrl } from '@/lib/logo';
import { cx } from './ui';

const initials = (name: string) => name.split(/\s|&/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

/** A brand's logo, or its initials on the brand colour when there's no logo yet. */
export function BrandMark({ brand, className }: { brand: Pick<Brand, 'name' | 'logo_path' | 'colours'> | null | undefined; className?: string }) {
  const url = useLogoUrl(brand?.logo_path);
  if (url) return <img src={url} alt="" className={cx('flex-none bg-white object-contain', className)} />;
  return (
    <span className={cx('grid flex-none place-items-center bg-cherry font-display font-extrabold text-white', className)} style={brand?.colours?.[0] ? { background: brand.colours[0] } : undefined}>
      {initials(brand?.name ?? '?')}
    </span>
  );
}
