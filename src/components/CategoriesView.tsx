import { Edit2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { STANDARD_CATEGORIES } from '../data/categories.ts';
import { Category } from '../types/game.ts';

interface CategoriesViewProps {
  customCategories: Category[];
  activeCategoryIds: string[];
  onAddCustom: (cat: Category) => void;
  onUpdateCustom: (cat: Category) => void;
  onDeleteCustom: (id: string) => void;
  onToggleActive: (id: string) => void;
}

export function CategoriesView({
  customCategories,
  activeCategoryIds,
  onAddCustom,
  onUpdateCustom,
  onDeleteCustom,
  onToggleActive,
}: CategoriesViewProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [samplesText, setSamplesText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setName('');
    setDescription('');
    setSamplesText('');
    setEditingId(null);
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Podaj nazwę kategorii.');
      return;
    }

    const allExisting = [...STANDARD_CATEGORIES, ...customCategories];
    const duplicate = allExisting.some(
      (c) =>
        c.id !== editingId &&
        c.name.toLocaleLowerCase('pl-PL') ===
          trimmedName.toLocaleLowerCase('pl-PL')
    );
    if (duplicate) {
      setError('Kategoria o takiej nazwie już istnieje.');
      return;
    }

    const sampleWords = samplesText
      .split(',')
      .map((s) => s.trim().slice(0, 60))
      .filter((s) => s.length >= 2)
      .slice(0, 20);

    if (editingId) {
      onUpdateCustom({
        id: editingId,
        name: trimmedName,
        isStandard: false,
        description: description.trim() || undefined,
        sampleWords: sampleWords.length > 0 ? sampleWords : undefined,
      });
    } else {
      const id = `custom_${Date.now().toString(36)}`;
      onAddCustom({
        id,
        name: trimmedName,
        isStandard: false,
        description: description.trim() || undefined,
        sampleWords: sampleWords.length > 0 ? sampleWords : undefined,
      });
    }
    resetForm();
  };

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description ?? '');
    setSamplesText((cat.sampleWords ?? []).join(', '));
    setError(null);
  };

  return (
    <div className="space-y-8 animate-sheet-enter">
      <div className="space-y-2 border-b border-[rgba(35,39,46,0.14)] pb-5">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#23272E]">
          Kategorie gry
        </h1>
        <p className="max-w-2xl text-sm text-[#58606D]">
          Standardowe kategorie korzystają ze wbudowanego polskiego słownika.
          Własne kategorie zapisują się lokalnie na tym urządzeniu i podlegają
          ręcznemu zatwierdzaniu graczy w trakcie podsumowania rundy.
        </p>
      </div>

      {/* Formularz dodawania / edycji własnej kategorii */}
      <form
        onSubmit={handleSubmit}
        className="rounded-md border border-[rgba(35,39,46,0.14)] bg-white/80 p-5 space-y-4"
      >
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold text-[#23272E]">
            {editingId ? 'Edytuj własną kategorię' : 'Dodaj własną kategorię'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-medium text-[#58606D] hover:text-[#23272E]"
            >
              Anuluj edycję
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label
              htmlFor="cat-name"
              className="block text-xs font-semibold text-[#58606D]"
            >
              Nazwa kategorii
            </label>
            <input
              id="cat-name"
              type="text"
              maxLength={28}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Np. Film, Marka auta, Deser"
              className="notebook-input w-full rounded-t px-2.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="cat-desc"
              className="block text-xs font-semibold text-[#58606D]"
            >
              Krótki opis (opcjonalnie)
            </label>
            <input
              id="cat-desc"
              type="text"
              maxLength={80}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Co zalicza się do tej kategorii"
              className="notebook-input w-full rounded-t px-2.5 py-2 text-sm"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="cat-samples"
              className="block text-xs font-semibold text-[#58606D]"
            >
              Przykładowe słowa (po przecinku)
            </label>
            <input
              id="cat-samples"
              type="text"
              value={samplesText}
              onChange={(e) => setSamplesText(e.target.value)}
              placeholder="Sernik, Szarlotka, Tarta"
              className="notebook-input w-full rounded-t px-2.5 py-2 text-sm"
            />
          </div>
        </div>

        {error && <p className="text-xs font-medium text-[#B9382C]">{error}</p>}

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-md bg-[#1E4D8C] px-4 py-2 text-sm font-semibold text-white hover:bg-[#173D70]"
        >
          <Plus className="h-4 w-4" />
          {editingId ? 'Zapisz zmiany' : 'Dodaj kategorię'}
        </button>
      </form>

      {/* Lista własnych kategorii */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          Twoje własne kategorie ({customCategories.length})
        </h2>
        {customCategories.length === 0 ? (
          <p className="text-sm text-[#58606D] py-4 border-b border-[rgba(35,39,46,0.1)]">
            Nie dodano jeszcze żadnych własnych kategorii. Użyj formularza
            powyżej, aby urozmaicić rozgrywkę.
          </p>
        ) : (
          <div className="divide-y divide-[rgba(35,39,46,0.12)] border-y border-[rgba(35,39,46,0.12)]">
            {customCategories.map((cat) => {
              const active = activeCategoryIds.includes(cat.id);
              return (
                <div
                  key={cat.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-[#23272E]">
                        {cat.name}
                      </span>
                      <span className="text-xs text-[#58606D]">
                        {active ? '· aktywna w grze' : '· wyłączona'}
                      </span>
                    </div>
                    {cat.description && (
                      <p className="text-xs text-[#58606D] mt-0.5">
                        {cat.description}
                      </p>
                    )}
                    {cat.sampleWords && cat.sampleWords.length > 0 && (
                      <p className="text-xs text-[#58606D] mt-0.5">
                        Przykłady: {cat.sampleWords.join(', ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleActive(cat.id)}
                      className={`rounded border px-3 py-1.5 text-xs font-medium ${
                        active
                          ? 'border-[#1E4D8C] text-[#1E4D8C] hover:bg-[#1E4D8C]/5'
                          : 'border-[rgba(35,39,46,0.2)] text-[#58606D] hover:text-[#23272E]'
                      }`}
                    >
                      {active ? 'Ukryj' : 'Aktywuj'}
                    </button>
                    <button
                      type="button"
                      aria-label={`Edytuj ${cat.name}`}
                      onClick={() => startEdit(cat)}
                      className="p-2 text-[#58606D] hover:text-[#1E4D8C]"
                    >
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Usuń ${cat.name}`}
                      onClick={() => onDeleteCustom(cat.id)}
                      className="p-2 text-[#58606D] hover:text-[#B9382C]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Lista kategorii standardowych */}
      <section className="space-y-3">
        <h2 className="font-display text-xl font-semibold text-[#23272E]">
          Kategorie standardowe (ze słownikiem)
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y sm:divide-y-0 sm:gap-y-4">
          {STANDARD_CATEGORIES.map((cat) => {
            const active = activeCategoryIds.includes(cat.id);
            return (
              <div
                key={cat.id}
                className="flex items-center justify-between gap-4 border-b border-[rgba(35,39,46,0.12)] py-3"
              >
                <div>
                  <div className="font-semibold text-sm text-[#23272E]">
                    {cat.name}
                  </div>
                  <div className="text-xs text-[#58606D]">
                    {cat.description}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleActive(cat.id)}
                  className={`rounded border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    active
                      ? 'border-[#1E4D8C] bg-[#1E4D8C] text-white'
                      : 'border-[rgba(35,39,46,0.2)] text-[#58606D] hover:text-[#23272E]'
                  }`}
                >
                  {active ? 'W grze' : 'Dodaj'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
