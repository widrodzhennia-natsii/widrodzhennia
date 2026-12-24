import React from 'react';
import { Button } from '../../../components/ui/Button';
import { TEAM_ROLE_BLUEPRINTS, TEAM_TRANSPORT_BLUEPRINTS } from '../coopMissions';
import type { CoopRole, CoopSyncTransport } from '../coop.types';

interface CoopTeamBlueprintPanelProps {
  teamActiveRole: CoopRole;
  teamTransport: CoopSyncTransport;
  onRotateRole: () => void;
  onSelectTransport: (transport: CoopSyncTransport) => void;
}

export const CoopTeamBlueprintPanel: React.FC<CoopTeamBlueprintPanelProps> = ({
  teamActiveRole,
  teamTransport,
  onRotateRole,
  onSelectTransport,
}) => (
  <div className="space-y-4">
    <div className="p-3.5 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-alt)] space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-sm text-[var(--primary-dark)]">
            👥 Командна офлайн-гра (2–4 учасники з ротацією ролей)
          </h3>
          <p className="text-xs text-[var(--text-muted)]">
            Закладена типізована основа згідно з <code>TEAM_COOP_FUTURE_PLAN.md</code>. QR-протокол і Web
            Bluetooth винесено на етап окремої деталізації.
          </p>
        </div>
        <Button type="button" size="sm" variant="accent" onClick={onRotateRole}>
          🔄 Симулювати ротацію ролі
        </Button>
      </div>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {TEAM_ROLE_BLUEPRINTS.map((roleInfo) => {
        const isActive = teamActiveRole === roleInfo.role;
        return (
          <div
            key={roleInfo.role}
            className="p-3 rounded-[var(--radius-sm)] border space-y-1.5 transition-all"
            style={{
              borderColor: isActive ? 'var(--accent)' : 'var(--border)',
              backgroundColor: isActive ? 'var(--hl-bg)' : 'var(--surface)',
              color: isActive ? 'var(--hl-text)' : 'var(--text)',
            }}
          >
            <div className="flex items-center justify-between gap-1 font-extrabold text-xs">
              <span>
                {roleInfo.icon} {roleInfo.title}
              </span>
              {isActive && <span className="text-[10px]">Активна</span>}
            </div>
            <p className="text-[11px] leading-snug opacity-90">{roleInfo.responsibility}</p>
            <div className="text-[10px] font-bold opacity-80 pt-1 border-t border-[var(--border)]">
              Фокус: {roleInfo.rotationFocus}
            </div>
          </div>
        );
      })}
    </div>

    <div className="space-y-2">
      <h4 className="font-extrabold text-xs text-[var(--primary-dark)] uppercase">
        Архітектура режимів без центрального сервера:
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {TEAM_TRANSPORT_BLUEPRINTS.map((tr) => {
          const selected = teamTransport === tr.transport;
          return (
            <button
              key={tr.transport}
              type="button"
              onClick={() => onSelectTransport(tr.transport)}
              className="p-3 rounded-[var(--radius-sm)] border text-left space-y-1 transition-all cursor-pointer"
              style={{
                borderColor: selected ? 'var(--accent)' : 'var(--border)',
                backgroundColor: selected ? 'var(--surface-alt)' : 'var(--surface)',
              }}
            >
              <div className="flex items-center justify-between gap-2 font-extrabold text-xs text-[var(--primary-dark)]">
                <span>
                  {tr.icon} {tr.title}
                </span>
                <span className="text-[10px] font-semibold text-[var(--text-muted)]">
                  {tr.statusLabel}
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)] leading-snug">{tr.summary}</p>
            </button>
          );
        })}
      </div>
    </div>
  </div>
);
