import { Category } from '../types/game.ts';

export const STANDARD_CATEGORIES: Category[] = [
  {
    id: 'panstwo',
    name: 'Państwo',
    isStandard: true,
    isDefaultActive: true,
    description: 'Nazwa kraju na świecie',
    sampleWords: ['Polska', 'Francja', 'Japonia'],
  },
  {
    id: 'miasto',
    name: 'Miasto',
    isStandard: true,
    isDefaultActive: true,
    description: 'Miasto w Polsce lub na świecie',
    sampleWords: ['Kraków', 'Paryż', 'Gdańsk'],
  },
  {
    id: 'roslina',
    name: 'Roślina',
    isStandard: true,
    isDefaultActive: true,
    description: 'Kwiat, drzewo, warzywo lub owoc',
    sampleWords: ['Tulipan', 'Dąb', 'Marchew'],
  },
  {
    id: 'zwierze',
    name: 'Zwierzę',
    isStandard: true,
    isDefaultActive: true,
    description: 'Ssak, ptak, ryba, gad lub owad',
    sampleWords: ['Wilk', 'Bocian', 'Słoń'],
  },
  {
    id: 'rzecz',
    name: 'Rzecz',
    isStandard: true,
    isDefaultActive: true,
    description: 'Przedmiot codziennego użytku',
    sampleWords: ['Lampa', 'Stół', 'Książka'],
  },
  {
    id: 'imie',
    name: 'Imię',
    isStandard: true,
    isDefaultActive: true,
    description: 'Imię żeńskie lub męskie',
    sampleWords: ['Anna', 'Marek', 'Zofia'],
  },
  {
    id: 'zawod',
    name: 'Zawód',
    isStandard: true,
    isDefaultActive: false,
    description: 'Profesja lub zajęcie',
    sampleWords: ['Lekarz', 'Piekarz', 'Architekt'],
  },
  {
    id: 'jedzenie',
    name: 'Jedzenie',
    isStandard: true,
    isDefaultActive: false,
    description: 'Potrawa, produkt lub wypiek',
    sampleWords: ['Pierogi', 'Bigos', 'Sernik'],
  },
  {
    id: 'sport',
    name: 'Sport',
    isStandard: true,
    isDefaultActive: false,
    description: 'Dyscyplina lub sprzęt sportowy',
    sampleWords: ['Tenis', 'Siatkówka', 'Boks'],
  },
  {
    id: 'kolor',
    name: 'Kolor',
    isStandard: true,
    isDefaultActive: false,
    description: 'Barwa lub odcień',
    sampleWords: ['Błękit', 'Zieleń', 'Czerwień'],
  },
];

export const DEFAULT_ACTIVE_CATEGORY_IDS = STANDARD_CATEGORIES.filter(
  (c) => c.isDefaultActive
).map((c) => c.id);
