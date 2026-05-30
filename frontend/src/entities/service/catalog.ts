export type ServiceStatus = 'public' | 'beta' | 'draft';

export type ServiceCatalogItem = {
  id: '3d_painting' | 'story' | 'story_theater' | 'printable' | 'scene';
  title: string;
  route: string;
  ageRange: string;
  status: ServiceStatus;
  primaryAction: string;
  requiresBackend: boolean;
  parentCoUseRecommended: boolean;
  description: string;
};

export type CreativeMission = {
  id: string;
  title: string;
  route: string;
  serviceId: ServiceCatalogItem['id'];
  prompt: string;
};

export const serviceCatalog: ServiceCatalogItem[] = [
  {
    id: '3d_painting',
    title: '3D Painting',
    route: '/painting',
    ageRange: '3-7',
    status: 'public',
    primaryAction: 'Choose a model',
    requiresBackend: true,
    parentCoUseRecommended: true,
    description: 'Paint a 2D projection and preview it on a 3D model.',
  },
  {
    id: 'story',
    title: 'Story Maker',
    route: '/story',
    ageRange: '3-7',
    status: 'public',
    primaryAction: 'Make a story',
    requiresBackend: false,
    parentCoUseRecommended: true,
    description: 'Pick bright choices and turn them into a gentle story.',
  },
  {
    id: 'story_theater',
    title: 'Story Theater',
    route: '/story',
    ageRange: '3-7',
    status: 'beta',
    primaryAction: 'Play a story',
    requiresBackend: false,
    parentCoUseRecommended: true,
    description: 'Turn story pages into a simple page-by-page theater.',
  },
  {
    id: 'printable',
    title: 'Printable Maker',
    route: '/printable',
    ageRange: '3-7',
    status: 'beta',
    primaryAction: 'Make a printable',
    requiresBackend: false,
    parentCoUseRecommended: true,
    description: 'Create coloring sheets, story pages, and activity cards for offline play.',
  },
  {
    id: 'scene',
    title: 'Sticker Scene Maker',
    route: '/scene',
    ageRange: '3-7',
    status: 'beta',
    primaryAction: 'Build a scene',
    requiresBackend: false,
    parentCoUseRecommended: true,
    description: 'Choose a background and arrange friendly scene stickers.',
  },
];

export const creativeMissions: CreativeMission[] = [
  {
    id: 'paint-sea-friend',
    title: 'Paint a sea friend',
    route: '/painting',
    serviceId: '3d_painting',
    prompt: 'Choose a model and use calm blue, yellow, and white colors.',
  },
  {
    id: 'make-courage-story',
    title: 'Make a courage story',
    route: '/story',
    serviceId: 'story',
    prompt: 'Pick a friend, a small problem, and the lesson Courage.',
  },
  {
    id: 'print-bedtime-page',
    title: 'Print a bedtime page',
    route: '/printable',
    serviceId: 'printable',
    prompt: 'Make one quiet page to read together before sleep.',
  },
];
