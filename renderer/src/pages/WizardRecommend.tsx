import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { ModelCard, ModelOption, InstallStatus } from '../components/ModelCard';
import { StepHeader } from '../components/StepHeader';
import { Loading, BackendError } from './WizardProbe';
import { ArrowLeftIcon, ArrowRightIcon } from '../icons';

type Catalog = { recommended_id: string; options: ModelOption[]; hardware: unknown };
type InstalledResp = { reachable: boolean; models: Record<string, { size_gb: number }> };

const STORAGE_KEY = 'lucy.selectedModelId';

export function WizardRecommend() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [installed, setInstalled] = useState<InstalledResp | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    api<Catalog>('/wizard/models/catalog')
      .then((c) => {
        setCatalog(c);
        // Restore prior selection if it's still in the catalog
        const prior = localStorage.getItem(STORAGE_KEY);
        const validPrior = prior && c.options.some((o) => o.model_id === prior);
        setSelected(validPrior ? prior : c.recommended_id);
      })
      .catch((e) => setErr(String(e)));

    // Opportunistic — degrade silently if Ollama isn't up
    api<InstalledResp>('/wizard/models/installed').then(setInstalled).catch(() => {
      setInstalled({ reachable: false, models: {} });
    });
  }, []);

  if (err) return <BackendError msg={err} />;
  if (!catalog) return <Loading label="Sizing models for your machine…" />;

  const statusFor = (modelId: string): InstallStatus => {
    if (!installed?.reachable) return 'unknown';
    return installed.models[modelId] ? 'installed' : 'absent';
    // Partial detection requires reading the blobs dir — deferred. The pull
    // step will detect partial state at download-time via Ollama's own
    // progress events (it skips already-cached layers).
  };

  const cont = () => {
    if (!selected) return;
    localStorage.setItem(STORAGE_KEY, selected);
    navigate('/wizard/install');
  };

  return (
    <div>
      <StepHeader
        step="02"
        title="Pick a model."
        subtitle="One brain to install. The recommended pick balances quality and speed for your hardware — but you can choose any. Lucy will note the trade-off."
      />

      {!installed?.reachable && (
        <div className="mb-4 text-[12px] text-zinc-500 animate-fade-in">
          Install-status badges will appear after the inference engine is installed (step 03).
        </div>
      )}

      <div className="space-y-3 animate-slide-up">
        {catalog.options.map((o) => (
          <ModelCard
            key={o.model_id}
            option={o}
            recommended={o.model_id === catalog.recommended_id}
            selected={o.model_id === selected}
            status={statusFor(o.model_id)}
            onSelect={() => setSelected(o.model_id)}
          />
        ))}
      </div>

      <div className="mt-10 flex justify-between items-center animate-slide-up">
        <Link to="/wizard/probe" className="btn-ghost">
          <ArrowLeftIcon size={14} /> Back
        </Link>
        <button onClick={cont} disabled={!selected} className="btn-primary">
          Continue <ArrowRightIcon size={16} />
        </button>
      </div>
    </div>
  );
}

// Re-export the storage key so WizardModel can read it from a single source
export const SELECTED_MODEL_KEY = STORAGE_KEY;
