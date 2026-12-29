import { useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

type Event = Fase & {
  OevId: string;
  DataFase: string | Date;
  Observacoes?: string;
  Responsavel?: string;
  Estado?: string;
  DataPrevista?: string;
};

export type Initiative = {
  IniId: string;
  IniNr: string;
  IniTitulo: string;
  description: string;
  IniTipo: string;
  /** Official name of the type, e.g. «Projeto de Resolução». */
  IniDescTipo?: string;
  /** Legislature, as a roman numeral. */
  IniLeg?: string;
  IniEventos: Event[];
};

type ParsedInitiative = Initiative & {
  latestEvent: Event;
  IniEventos: (Event & { DataFase: Date })[];
};

type Fase = {
  CodigoFase: string;
  Fase: string;
};

type InitiativesListMetadata = {
  total?: number;
  totalByFase?: Record<string, number>;
  fasesList?: Record<string, string>;
};

export const useInitiatives = () => {
  const fetchInitiatives = useCallback(async (): Promise<Initiative[]> => {
    const url = import.meta.env.VITE_INITIATIVES_URL;
    if (!url) throw new Error('VITE_INITIATIVES_URL is not defined');
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Failed to fetch initiatives: ${response.status}`);
    }

    return response.json();
  }, []);

  const { isError, isFetching, isSuccess, data, error, refetch } = useQuery({
    queryKey: ['initiatives'],
    queryFn: fetchInitiatives,
    staleTime: 60 * 60 * 1000, // 1 hour - data syncs daily
    retry: 2,
  });

  const parsedData = useMemo<ParsedInitiative[]>(() => {
    if (!data) return [];
    return data.map((initiative) => {
      return {
        ...initiative,
        latestEvent: initiative.IniEventos[initiative.IniEventos.length - 1],
        IniEventos: initiative.IniEventos.map((event) => ({
          ...event,
          DataFase: new Date(event.DataFase as string),
        })),
      };
    });
  }, [data]);

  const metadata = useMemo<InitiativesListMetadata>(() => {
    if (!parsedData.length) return {};

    const fasesList: Record<string, string> = {};

    // Using for...of instead of forEach
    for (const initiative of parsedData) {
      for (const event of initiative.IniEventos) {
        if (fasesList[event.CodigoFase]) continue;
        fasesList[event.CodigoFase] = event.Fase;
      }
    }

    const totalByFase = parsedData.reduce((acc: Record<string, number>, initiative) => {
      const phase = initiative.latestEvent.CodigoFase;
      if (!acc[phase]) {
        acc[phase] = 0;
      }
      acc[phase]++;
      return acc;
    }, {});

    return {
      total: parsedData.length,
      totalByFase,
      fasesList,
    };
  }, [parsedData]);

  return {
    initiatives: parsedData,
    metadata,
    // A refresh behind data already on screen is not loading; a new try after an error is.
    isLoading: isFetching && !data,
    isError: isError && !isFetching,
    isSuccess,
    error,
    refetch,
  };
};
