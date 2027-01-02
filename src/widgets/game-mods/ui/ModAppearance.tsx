import React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';

import { $api } from '@/services/api.service';
import { Button } from '@/shared/ui/button';

import catalog from './catalog.json';

type Card = {
  name: string;
  category: string;
  customIcon: boolean;
  icon?: string | null;
  illustration?: string | null;
};
type Props = { profile: string; name: string; title?: string; description?: string };
type Upload = File | null | undefined; // new, reset, unchanged
const categories: Record<string, string> = {
  auto: 'Автоматически', social: 'Общение', performance: 'Оптимизация', visual: 'Графика',
  map: 'Навигация', gameplay: 'Геймплей', interface: 'Интерфейс', sound: 'Звук',
  cosmetic: 'Внешний вид', other: 'Другое',
};

function resolve(category: string, ...sources: string[]) {
  for (const source of sources) {
    const key = source.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    const index = catalog.findIndex(item =>
      (category === 'auto' || item.category === category) && item.keywords.some(k => key.includes(k)));
    if (index >= 0) return index;
  }
  const first = catalog.findIndex(item => item.category === category);
  return first >= 0 ? first : 8;
}

function Artwork({ label, file, existing, index, sheet, onChange, custom }: {
  label: string; file: Upload; existing?: string | null; index: number; sheet: string;
  onChange: (value: Upload) => void; custom: boolean;
}) {
  const [url, setUrl] = React.useState<string>();
  React.useEffect(() => {
    if (!file) return;
    const value = URL.createObjectURL(file);
    setUrl(value);
    return () => URL.revokeObjectURL(value);
  }, [file]);
  const icon = sheet === 'icons';
  const src = file ? url : file === undefined && existing ? 'data:image/webp;base64,' + existing : null;
  const style = src ? { background: 'url("' + src + '") center / contain no-repeat' } : {
    backgroundImage: 'url(/mods/' + sheet + '.webp)', backgroundSize: '400% 500%',
    backgroundPosition: ((index % 4) * 100 / 3) + '% ' + (Math.floor(index / 4) * 25) + '%',
  };
  return (
    <div className="rounded-xl border border-white/10 bg-white/[.035] p-3">
      <div className="flex items-center justify-between gap-2 text-sm font-medium">
        {label}
        {(file || (file === undefined && custom)) && (
          <button type="button" className="text-xs text-violet-300 hover:underline"
            onClick={() => onChange(null)}>Сбросить</button>
        )}
      </div>
      <div className="flex h-24 items-center justify-center">
        <div className={icon ? 'h-12 w-12' : 'h-[84px] w-[120px]'}
          style={style} />
      </div>
      <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-violet-400/15 py-2 text-xs text-violet-200 hover:bg-violet-400/25 focus-within:ring">
        <ImagePlus size={15} />Выбрать файл
        <input type="file" className="sr-only" aria-label={label} accept="image/png,image/jpeg,image/webp"
          onChange={event => {
            const picked = event.target.files?.[0];
            event.target.value = '';
            if (!picked) return;
            if (!['image/png', 'image/jpeg', 'image/webp'].includes(picked.type) ||
              !picked.size || picked.size > 2 * 1024 * 1024) {
              toast.error('Выберите PNG, JPEG или WebP до 2 МБ');
              return;
            }
            onChange(picked);
          }} />
      </label>
      <div className="mt-2 truncate text-center text-xs text-violet-200/75">
        {file?.name ?? (file === undefined && custom ? 'Загружено вручную'
          : file === undefined && existing ? 'Из JAR' : 'Автоподбор')}
      </div>
    </div>
  );
}

export function ModAppearance(props: Props) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="mt-2 max-w-xl">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-lg bg-violet-500/10 px-3 py-2 text-sm font-medium text-violet-700 dark:text-violet-300">
        <ImagePlus size={16}/> Оформление в лаунчере
        <ChevronDown size={16} className={open ? 'rotate-180' : ''}/>
      </button>
      {open && <Editor {...props} />}
    </div>
  );
}

function Editor({ profile, name, title, description }: Props) {
  const queryClient = useQueryClient();
  const url = '/profiles/' + encodeURIComponent(profile) + '/mods/appearance';
  const queryKey = ['mods', 'appearance', profile];
  const query = useQuery({
    queryKey, queryFn: async () => (await $api.get<Card[]>(url)).data, staleTime: 30000,
    select: cards => cards.find(item => item.name === name),
  });
  const [category, setCategory] = React.useState<string>();
  const [icon, setIcon] = React.useState<Upload>();
  const [art, setArt] = React.useState<Upload>();
  const [busy, setBusy] = React.useState(false);
  const card = query.data;
  if (query.isPending) return <p className="p-3 text-sm">Загружаем оформление…</p>;
  if (!card || query.isError) return (
    <Button variant="link" onClick={() => query.refetch()}>Не удалось загрузить. Повторить</Button>
  );
  const current = category ?? card.category;
  const index = resolve(current, name, title ?? '', description ?? '');
  const save = async () => {
    const data = new FormData();
    data.set('name', name);
    data.set('category', current);
    if (icon) data.set('icon', icon);
    if (art) data.set('illustration', art);
    if (icon === null) data.set('clearIcon', 'true');
    if (art === null) data.set('clearIllustration', 'true');
    setBusy(true);
    try {
      await $api.put(url, data);
      await queryClient.invalidateQueries({ queryKey });
      setIcon(undefined);
      setArt(undefined);
      setCategory(undefined);
      toast.success('Оформление сохранено');
    } catch {
      toast.error('Не удалось сохранить. Проверьте формат, размер изображений и права на изменение сборки.');
    } finally { setBusy(false); }
  };
  return (
    <fieldset disabled={busy} className="mt-3 min-w-0 space-y-3 rounded-2xl border border-violet-300/25 bg-[#191629] p-4 text-white">
      <label className="block text-sm">Категория
        <select className="mt-2 block w-full rounded-lg border border-violet-300/25 bg-[#282039] p-2"
          value={current} onChange={e => setCategory(e.target.value)}>
          {Object.entries(categories).map(([id, label]) => <option value={id} key={id}>{label}</option>)}
        </select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <Artwork label="Иконка" file={icon} existing={card.icon} custom={card.customIcon}
          index={index} sheet="icons" onChange={setIcon} />
        <Artwork label="3D-иллюстрация" file={art} existing={card.illustration} custom={!!card.illustration}
          index={index} sheet="art" onChange={setArt} />
      </div>
      <p className="whitespace-normal text-xs leading-5 text-violet-100/75">
        PNG, JPEG или WebP до 2 МБ и 8 Мп. Лучше всего подходят квадратная иконка и иллюстрация на прозрачном фоне.
        После сброса лаунчер возьмёт иконку из JAR, если она есть.
      </p>
      <Button type="button" onClick={save} className="bg-violet-300 text-[#231735] hover:bg-violet-200"
        disabled={busy || (current === card.category && icon === undefined && art === undefined)}>
        {busy ? 'Сохраняем…' : 'Сохранить оформление'}
      </Button>
    </fieldset>
  );
}
