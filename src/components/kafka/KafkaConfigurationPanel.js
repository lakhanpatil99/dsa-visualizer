import React from 'react';
import { CONFIG_DEFINITIONS } from '../../../lib/kafka/kafkaCatalog';
import { DEFAULT_KAFKA_CONFIG, evaluateConfigEffects } from '../../../lib/kafka/kafkaSimulationEngine';

export default function KafkaConfigurationPanel({ config, onChangeConfig, compact = false }) {
  const effects = evaluateConfigEffects(config);

  const handleField = (key, value) => {
    onChangeConfig({ ...config, [key]: value });
  };

  return (
    <section
      aria-label="Kafka Configuration Playground"
      className="rounded-2xl bg-[#FFFDF8] dark:bg-[#24231F] border border-[#DED9CE] dark:border-[#383630] p-4 sm:p-5 space-y-4 shadow-2xs"
    >
      <div className="flex items-start justify-between gap-2 border-b border-[#DED9CE] dark:border-[#383630] pb-3">
        <div>
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#EF592A]">
            Cluster Configuration
          </span>
          <h3 className="text-base sm:text-lg font-serif font-bold text-[#24231F] dark:text-[#FFFDF8]">
            Kafka Tuning &amp; Properties
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onChangeConfig({ ...DEFAULT_KAFKA_CONFIG })}
          className="px-2.5 py-1 rounded-lg border border-[#DED9CE] dark:border-[#383630] hover:border-[#EF592A] text-[11px] font-mono font-bold text-[#69665F] dark:text-[#A09D95]"
        >
          Reset Defaults
        </button>
      </div>

      {/* Live Simulated Impact Readout */}
      <div className="grid grid-cols-2 gap-2 text-xs font-mono">
        <div className="p-2.5 rounded-xl bg-[#E4E9DD]/60 dark:bg-[#28382F]/60 border border-[#28533D]/20">
          <div className="text-[10px] text-[#69665F] dark:text-[#A09D95]">Simulated Speedup</div>
          <div className="text-base font-extrabold text-[#28533D] dark:text-[#88C49F]">
            {effects.throughputMultiplier}x
          </div>
        </div>
        <div className="p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630]">
          <div className="text-[10px] text-[#69665F] dark:text-[#A09D95]">Simulated Latency</div>
          <div className="text-base font-extrabold text-[#EF592A]">
            ~{effects.estimatedLatencyMs} ms
          </div>
        </div>
        <div className="col-span-2 p-2.5 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[#69665F] dark:text-[#8E8B83]">Durability:</span>
          <strong className="text-[#24231F] dark:text-[#FFFDF8] text-right">
            {effects.durabilityLevel}
          </strong>
        </div>
      </div>

      {/* Selectors for Acknowledgment Mode & Compression */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <label className="block space-y-1 text-xs">
          <span className="flex items-center justify-between font-mono text-[11px] font-bold text-[#24231F] dark:text-[#EAE7DF]">
            <span>Acknowledgment Mode</span>
            <code className="text-[10px] text-[#28533D] dark:text-[#88C49F]">acks</code>
          </span>
          <select
            value={config.acks}
            onChange={(e) => handleField('acks', e.target.value)}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] font-mono text-xs text-[#24231F] dark:text-[#FFFDF8]"
          >
            <option value="0">acks=0 (Fire &amp; Forget)</option>
            <option value="1">acks=1 (Leader Only)</option>
            <option value="all">acks=all (Full ISR Sync)</option>
          </select>
        </label>

        <label className="block space-y-1 text-xs">
          <span className="flex items-center justify-between font-mono text-[11px] font-bold text-[#24231F] dark:text-[#EAE7DF]">
            <span>Compression Codec</span>
            <code className="text-[10px] text-[#28533D] dark:text-[#88C49F]">compression.type</code>
          </span>
          <select
            value={config.compressionType}
            onChange={(e) => handleField('compressionType', e.target.value)}
            className="w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#DED9CE] dark:border-[#383630] bg-[#FAF8F3] dark:bg-[#1C1B18] font-mono text-xs text-[#24231F] dark:text-[#FFFDF8]"
          >
            <option value="none">none (Uncompressed)</option>
            <option value="snappy">snappy (Balanced)</option>
            <option value="lz4">lz4 (Fast Throughput)</option>
            <option value="zstd">zstd (Best Ratio)</option>
          </select>
        </label>
      </div>

      {/* Numeric Range Sliders */}
      <div className={compact ? 'space-y-3' : 'grid grid-cols-1 md:grid-cols-2 gap-3.5'}>
        {CONFIG_DEFINITIONS.map((def) => {
          const val = config[def.key] ?? def.min;
          return (
            <div
              key={def.key}
              className="p-3 rounded-xl bg-[#FAF8F3] dark:bg-[#1C1B18] border border-[#DED9CE] dark:border-[#383630] space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <label htmlFor={`cfg-${def.key}`} className="font-semibold text-[#24231F] dark:text-[#FFFDF8]">
                  {def.label}
                </label>
                <span className="font-mono font-bold text-[#EF592A]">
                  {val}
                  {def.unit}
                </span>
              </div>
              <input
                id={`cfg-${def.key}`}
                type="range"
                min={def.min}
                max={def.max}
                step={def.step}
                value={val}
                onChange={(e) => handleField(def.key, Number(e.target.value))}
                className="w-full accent-[#28533D] cursor-pointer"
              />
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <code className="font-mono text-[#28533D] dark:text-[#88C49F]">{def.kafkaProperty}</code>
              </div>
              {!compact && (
                <p className="text-[11px] text-[#69665F] dark:text-[#A09D95] leading-snug">
                  {def.description}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <p className="text-[10px] font-mono text-[#69665F] dark:text-[#8E8B83] leading-relaxed border-t border-[#DED9CE] dark:border-[#383630] pt-2.5">
        Simulation Note: Throughput &amp; latency values are educational model estimates mapped to real Apache Kafka property keys.
      </p>
    </section>
  );
}
