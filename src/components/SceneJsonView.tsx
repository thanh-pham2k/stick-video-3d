import React, { useEffect, useState } from 'react';
import { Check, Copy, Download, RotateCcw } from 'lucide-react';
import sceneSchemaRaw from '../scenes/scene.schema.json';
import { GOLDEN_DEMO_SCENE, validateSceneDocument } from '../scenes/goldenDemo';
import type { SceneDocument } from '../engine/types';

interface SceneJsonViewProps {
  scene: SceneDocument;
  onApplyScene: (next: SceneDocument) => void;
}

export const SceneJsonView: React.FC<SceneJsonViewProps> = ({ scene, onApplyScene }) => {
  const [text, setText] = useState(() => JSON.stringify(scene, null, 2));
  const [subTab, setSubTab] = useState<'scene' | 'schema'>('scene');
  const [error, setError] = useState<string | null>(null);
  const [appliedBanner, setAppliedBanner] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setText(JSON.stringify(scene, null, 2));
  }, [scene]);

  const handleApply = () => {
    try {
      const parsed = JSON.parse(text);
      const result = validateSceneDocument(parsed);
      if (!result.valid) {
        setError(result.error);
        return;
      }
      setError(null);
      onApplyScene(result.scene);
      setAppliedBanner(true);
      setTimeout(() => setAppliedBanner(false), 2400);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Invalid JSON syntax.');
    }
  };

  const handleReset = () => {
    setError(null);
    onApplyScene(GOLDEN_DEMO_SCENE);
    setText(JSON.stringify(GOLDEN_DEMO_SCENE, null, 2));
  };

  const handleCopy = async () => {
    const content = subTab === 'scene' ? text : JSON.stringify(sceneSchemaRaw, null, 2);
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const content = subTab === 'scene' ? text : JSON.stringify(sceneSchemaRaw, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = subTab === 'scene' ? `${scene.id}.scene.json` : 'scene.schema.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-full flex flex-col px-8 py-6 max-w-[1260px] mx-auto w-full min-h-0">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4 shrink-0">
        <div>
          <h2 className="text-base font-semibold text-white">Scene Composer JSON</h2>
          <p className="text-xs text-[#8C95AA] mt-0.5">
            Declarative data-driven storyboard schema — edit shots, motions, emotions, or skins directly and apply to the live stage or MP4 renderer.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-[#151821] border border-[#222736] rounded-lg mr-2">
            <button
              type="button"
              onClick={() => setSubTab('scene')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'scene' ? 'bg-[#23293A] text-white' : 'text-[#8C95AA] hover:text-white'
              }`}
            >
              Active Storyboard
            </button>
            <button
              type="button"
              onClick={() => setSubTab('schema')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subTab === 'schema' ? 'bg-[#23293A] text-white' : 'text-[#8C95AA] hover:text-white'
              }`}
            >
              JSON Schema
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C5CDDF] bg-[#161A24] hover:bg-[#1F2534] border border-[#242A3A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#C5CDDF] bg-[#161A24] hover:bg-[#1F2534] border border-[#242A3A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download
          </button>

          {subTab === 'scene' && (
            <>
              <button
                type="button"
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#9AA3B8] hover:text-white bg-[#161A24] hover:bg-[#1F2534] border border-[#242A3A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
              <button
                type="button"
                onClick={handleApply}
                className="px-4 py-1.5 text-xs font-semibold text-[#0D0F14] bg-amber-500 hover:bg-amber-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Apply to Stage
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-3 px-4 py-2.5 rounded-lg bg-red-950/50 border border-red-800/60 text-xs text-red-200 shrink-0">
          Validation error: {error}
        </div>
      )}

      {appliedBanner && (
        <div className="mb-3 px-4 py-2.5 rounded-lg bg-emerald-950/50 border border-emerald-800/60 text-xs text-emerald-200 shrink-0">
          Scene JSON validated and applied to the live stage.
        </div>
      )}

      <div className="flex-1 min-h-0 border border-[#222736] rounded-xl overflow-hidden bg-[#0B0D12]">
        {subTab === 'scene' ? (
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="w-full h-full p-5 bg-transparent text-[#D6DDF0] font-mono text-xs leading-relaxed resize-none focus:outline-none"
          />
        ) : (
          <pre className="w-full h-full p-5 overflow-auto text-[#B7C3DD] font-mono text-xs leading-relaxed">
            {JSON.stringify(sceneSchemaRaw, null, 2)}
          </pre>
        )}
      </div>
    </div>
  );
};
