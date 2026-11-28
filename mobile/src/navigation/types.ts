export type MemoryPhoto = {
  id: number;
  url: string | null;
  file_name: string | null;
  content_type: string;
  sort_order: number;
};

export type MemoryLabel = {
  id: number;
  name: string;
};

export type Memory = {
  id: number;
  title: string;
  story: string | null;
  memory_date: string;
  location: string | null;
  is_saved: boolean;
  photos: MemoryPhoto[];
  people: MemoryLabel[];
  feelings: MemoryLabel[];
  tags: MemoryLabel[];
};

export type Person = {
  id: number;
  name: string;
  memory_count: number;
  cover_url: string | null;
};

export type TabParamList = {
  Home: undefined;
  Explore: undefined;
  Saved: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  AddMemory: undefined;
  EditMemory: {
    memory: Memory;
  };
  MemoryDetail: {
    memory: Memory;
  };
  People: undefined;
  PersonMemories: {
    person: Person;
  };
};
