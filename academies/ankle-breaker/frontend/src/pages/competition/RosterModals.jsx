import { useEffect, useState } from "react";
import { LuSearch, LuUserPlus } from "react-icons/lu";
import { Banner, Button, Dropdown, List, ListItem, Modal, Switch, Tag, TextField, formatTel, nfc } from "../../design-system";
import { AGE_BASIS_OPTIONS, GENDERS, POSITION_OPTIONS, ROSTER_GENDER_OPTIONS } from "../../constants/competition";
import { ApiError, api } from "../../utils/api";
import MemberFormModal from "../member/MemberFormModal";

const text = (v) => (v == null ? "" : String(v));

/** 로스터 등록・수정 (11): 나이・성별은 참가 조건 */
export function RosterFormModal({ roster, onClose, onSaved, footerAction }) {
  const isNew = !roster;
  const [values, setValues] = useState({
    name: roster?.name ?? "",
    age_min: text(roster?.age_min),
    age_max: text(roster?.age_max),
    gender: roster?.gender ?? "any",
    age_basis: roster?.age_basis ?? "korean_year_age",
    description: roster?.description ?? "",
    is_active: roster?.is_active ?? true,
  });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (key) => (v) => {
    setValues((s) => ({ ...s, [key]: v }));
    setErrors((s) => ({ ...s, [key]: undefined }));
  };
  const save = async () => {
    if (!values.name.trim()) {
      setErrors({ name: "로스터명을 입력하세요." });
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const body = {
        ...values,
        name: nfc(values.name.trim()),
        age_min: values.age_min === "" ? null : Number(values.age_min),
        age_max: values.age_max === "" ? null : Number(values.age_max),
        description: nfc(values.description.trim()),
      };
      const { data } = isNew ? await api("/api/competition/rosters", { method: "POST", body }) : await api(`/api/competition/rosters/${roster.id}`, { method: "PUT", body });
      onSaved(data, body.name);
    } catch (err) {
      if (err instanceof ApiError && err.fields) setErrors(err.fields);
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={isNew ? "로스터 추가" : "로스터 수정"} size="md" actions={2} onConfirm={save} confirmProps={{ children: isNew ? "추가" : "저장", loading: saving }} note={!isNew && footerAction}>
      <div className="ds-stack">
        {formError && <Banner tone="error" title={formError} />}
        <TextField label="로스터명" placeholder="예: U12_BOYS" value={values.name} onValueChange={set("name")} error={errors.name} limit={50} required />
        <div className="comp-form-row comp-form-row--3">
          <TextField label="나이 MIN" inputMode="numeric" suffix="세" value={values.age_min} onValueChange={set("age_min")} error={errors.age_min} />
          <TextField label="나이 MAX" inputMode="numeric" suffix="세" value={values.age_max} onValueChange={set("age_max")} error={errors.age_max} />
          <Dropdown label="성별" options={ROSTER_GENDER_OPTIONS} value={values.gender} onChange={set("gender")} />
        </div>
        <Dropdown label="나이 기준" options={AGE_BASIS_OPTIONS} value={values.age_basis} onChange={set("age_basis")} hint="오늘 기준으로 판정하고, 대회에 불러올 때 대회 시작일 기준으로 다시 확인합니다." />
        <TextField label="설명" value={values.description} onValueChange={set("description")} error={errors.description} limit={255} />
        {!isNew && <Switch label="사용" checked={values.is_active} onChange={set("is_active")} />}
      </div>
    </Modal>
  );
}

/** 선수 추가: 회원 검색 → 조건에 맞는 회원 선택 → 백넘버・포지션 */
export function AddPlayerModal({ roster, onClose, onSaved }) {
  const [q, setQ] = useState("");
  const [list, setList] = useState({ q: null, items: [] });
  const [picked, setPicked] = useState(null);
  const [back, setBack] = useState("");
  const [position, setPosition] = useState("");
  const [creating, setCreating] = useState(false);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api(`/api/competition/rosters/${roster.id}/candidates?q=${encodeURIComponent(q.trim())}`)
        .then(({ data }) => alive && setList({ q, items: data }))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, roster.id, reload]);

  const save = async () => {
    if (!picked) return setErrors({ member_id: "선수를 고르세요." });
    setSaving(true);
    try {
      const { data } = await api(`/api/competition/rosters/${roster.id}/players`, {
        method: "POST",
        body: { member_id: picked.id, back_number: back === "" ? null : Number(back), position: position || null },
      });
      onSaved(data, picked.name);
    } catch (err) {
      setErrors(err.fields ?? { member_id: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Modal open onClose={(why) => why !== "confirm" && onClose()} title={`${roster.name}에 선수 추가`} size="md" actions={2} onConfirm={save} confirmProps={{ children: "추가", loading: saving, disabled: !picked }}>
        <div className="ds-stack">
          <div className="comp-search">
            <TextField aria-label="회원 검색" icon={LuSearch} placeholder="이름・연락처로 회원 검색" value={q} onValueChange={setQ} error={errors.member_id} />
            <Button variant="outline" icon={LuUserPlus} onClick={() => setCreating(true)}>
              새 회원
            </Button>
          </div>
          <div className="comp-pick">
            <List empty={list.q === null ? "불러오는 중…" : "찾는 회원이 없습니다. 새 회원으로 등록하세요."}>
              {list.items.map((m) => (
                <ListItem
                  key={m.id}
                  title={`${m.name} · ${GENDERS[m.gender]}`}
                  subtitle={[m.birth_date, m.phone && formatTel(m.phone), m.branch_name].filter(Boolean).join(" · ")}
                  trailing={m.disabled ? <Tag size="sm">{m.reason}</Tag> : picked?.id === m.id ? <Tag size="sm" tone="blue">선택</Tag> : null}
                  selected={picked?.id === m.id}
                  onClick={m.disabled ? undefined : () => {
                    setPicked(m);
                    setErrors({});
                  }}
                />
              ))}
            </List>
          </div>
          <p className="comp-hint">나이・성별 조건(오늘 기준)에 맞지 않는 회원은 고를 수 없습니다.</p>
          <div className="comp-form-row">
            <TextField label="백넘버" inputMode="numeric" value={back} onValueChange={setBack} error={errors.back_number} />
            <Dropdown label="포지션" placeholder="선택" clearable options={POSITION_OPTIONS} value={position} onChange={(v) => setPosition(v ?? "")} />
          </div>
        </div>
      </Modal>
      {creating && (
        <MemberFormModal
          prefill={{ name: q.trim() }}
          onClose={() => setCreating(false)}
          onSaved={(m) => {
            setCreating(false);
            setQ(m.name);
            setReload((n) => n + 1);
          }}
        />
      )}
    </>
  );
}

/** 로스터 선수 수정: 백넘버・포지션・사용, 로스터에서 빼기 */
export function RosterPlayerModal({ player, onClose, onSaved, footerAction }) {
  const [back, setBack] = useState(text(player.back_number));
  const [position, setPosition] = useState(player.position ?? "");
  const [active, setActive] = useState(player.is_active);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      const { data } = await api(`/api/competition/roster-players/${player.id}`, {
        method: "PUT",
        body: { back_number: back === "" ? null : Number(back), position: position || null, is_active: active },
      });
      onSaved(data);
    } catch (err) {
      setError(err.fields?.back_number ?? err.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <Modal open onClose={(why) => why !== "confirm" && onClose()} title={`${player.name} · ${player.roster_name}`} size="sm" actions={2} onConfirm={save} confirmProps={{ children: "저장", loading: saving }} note={footerAction}>
      <div className="ds-stack">
        {player.ineligible && <Banner tone="warning" title="참가 조건에서 벗어났습니다" description={player.ineligible} />}
        <div className="comp-form-row">
          <TextField label="백넘버" inputMode="numeric" value={back} onValueChange={(v) => { setBack(v); setError(null); }} error={error} />
          <Dropdown label="포지션" placeholder="선택" clearable options={POSITION_OPTIONS} value={position} onChange={(v) => setPosition(v ?? "")} />
        </div>
        <Switch label="사용" description="끄면 대회에 로스터를 불러올 때 빠집니다." checked={active} onChange={setActive} />
        <p className="comp-hint">이름・생년월일・연락처는 회원 정보를 그대로 씁니다.</p>
      </div>
    </Modal>
  );
}
