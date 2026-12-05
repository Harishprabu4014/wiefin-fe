import { useEffect, useRef, useState } from 'react';
import { fetchScopedMeta } from '../api/reports';
import type { HubMetaResponse } from '../types/reports';

export type ProjectOption = HubMetaResponse['projects'][number];
export type ModuleOption = HubMetaResponse['modules'][number];

export function useCascadingProjectModule(meta: HubMetaResponse | null) {
  const [clientId, setClientId] = useState<string>('');
  const [projectId, setProjectId] = useState<string>('');
  const [moduleId, setModuleId] = useState<string>('');
  const [projectOptions, setProjectOptions] = useState<ProjectOption[]>([]);
  const [moduleOptions, setModuleOptions] = useState<ModuleOption[]>([]);
  const [loadingProjects, setLoadingProjects] = useState<boolean>(false);
  const [loadingModules, setLoadingModules] = useState<boolean>(false);
  const reqSeqRef = useRef<number>(0);

  useEffect(() => {
    if (!meta) {
      setProjectOptions([]);
      setModuleOptions([]);
      return;
    }
    if (!clientId) {
      setProjectOptions(meta.projects || []);
    }
    if (!clientId && !projectId) {
      setModuleOptions(meta.modules || []);
    }
  }, [meta, clientId, projectId]);

  const handleClientChange = async (nextClientId: string) => {
    const seq = ++reqSeqRef.current;
    setClientId(nextClientId);
    setProjectId('');
    setModuleId('');

    if (!nextClientId) {
      setLoadingProjects(false);
      setLoadingModules(false);
      setProjectOptions(meta?.projects || []);
      setModuleOptions(meta?.modules || []);
      return;
    }

    setLoadingProjects(true);
    setLoadingModules(true);
    try {
      const res = await fetchScopedMeta({ client_id: nextClientId });
      if (reqSeqRef.current !== seq) return;
      setProjectOptions(res.projects || []);
      setModuleOptions(res.modules || []);
    } catch {
      if (reqSeqRef.current !== seq) return;
      setProjectOptions([]);
      setModuleOptions([]);
    } finally {
      if (reqSeqRef.current === seq) {
        setLoadingProjects(false);
        setLoadingModules(false);
      }
    }
  };

  const handleProjectChange = async (nextProjectId: string) => {
    const seq = ++reqSeqRef.current;
    setProjectId(nextProjectId);
    setModuleId('');

    if (!nextProjectId) {
      if (!clientId) {
        setLoadingModules(false);
        setModuleOptions(meta?.modules || []);
        return;
      }
      setLoadingModules(true);
      try {
        const res = await fetchScopedMeta({ client_id: clientId });
        if (reqSeqRef.current !== seq) return;
        setModuleOptions(res.modules || []);
      } catch {
        if (reqSeqRef.current !== seq) return;
        setModuleOptions([]);
      } finally {
        if (reqSeqRef.current === seq) {
          setLoadingModules(false);
        }
      }
      return;
    }

    setLoadingModules(true);
    try {
      const res = await fetchScopedMeta({
        client_id: clientId || undefined,
        project_id: nextProjectId,
      });
      if (reqSeqRef.current !== seq) return;
      setModuleOptions(res.modules || []);
    } catch {
      if (reqSeqRef.current !== seq) return;
      setModuleOptions([]);
    } finally {
      if (reqSeqRef.current === seq) {
        setLoadingModules(false);
      }
    }
  };

  return {
    clientId,
    projectId,
    moduleId,
    setModuleId,
    projectOptions,
    moduleOptions,
    loadingProjects,
    loadingModules,
    handleClientChange,
    handleProjectChange,
  };
}
