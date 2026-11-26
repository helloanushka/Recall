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
  photos: MemoryPhoto[];
  people: MemoryLabel[];
  feelings: MemoryLabel[];
  tags: MemoryLabel[];
};

export type RootStackParamList = {
  Main: undefined;
  AddMemory: undefined;
  EditMemory: {
    memory: Memory;
  };
  MemoryDetail: {
    memory: Memory;
  };
};
