"use client";

import {
  CopyOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Progress,
  Row,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import {
  useEffect,
  useMemo,
  useState,
  useTransition,
  type ReactElement,
  type ReactNode,
} from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  getRiotIdStats,
  type RiotStatsResult,
} from "@/lib/actions/riot-stats";
import {
  championIconUrl,
  itemIconUrl,
  summonerSpellMeta,
} from "@/lib/riot/ddragon";
import { formatQueue, formatQueueType } from "@/lib/riot/queues";

const WIN_COLOR = "#52c41a";
const LOSS_COLOR = "#ff4d4f";

function formatDuration(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function IconImg({
  src,
  alt,
  size = 22,
}: {
  src: string | null;
  alt: string;
  size?: number;
}) {
  if (!src) {
    return (
      <span
        style={{
          width: size,
          height: size,
          display: "inline-block",
          background: "var(--border-color)",
          borderRadius: 4,
        }}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{ borderRadius: 4, display: "block" }}
    />
  );
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Card size="small" styles={{ body: { padding: 16 } }}>
      <div style={{ color: "var(--muted)", fontSize: 12, marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.2 }}>
        {value}
      </div>
      {hint ? (
        <div style={{ color: "var(--muted)", fontSize: 12, marginTop: 6 }}>
          {hint}
        </div>
      ) : null}
    </Card>
  );
}

function ChartCard({
  title,
  children,
  height = 280,
}: {
  title: string;
  children: ReactNode;
  height?: number;
}) {
  return (
    <Card
      size="small"
      title={title}
      styles={{ body: { height, paddingTop: 12 } }}
    >
      <ResponsiveContainer width="100%" height="100%">
        {children as ReactElement}
      </ResponsiveContainer>
    </Card>
  );
}

async function copyText(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.left = "-9999px";
  document.body.appendChild(area);
  area.select();
  document.execCommand("copy");
  document.body.removeChild(area);
}

export function RiotStatsPanel({
  riotIdRecordId,
  riotIdLabel,
}: {
  riotIdRecordId: string;
  riotIdLabel: string;
}) {
  const { message } = App.useApp();
  const [pending, startTransition] = useTransition();
  const [copying, setCopying] = useState(false);
  const [result, setResult] = useState<RiotStatsResult | null>(null);

  function load() {
    startTransition(async () => {
      const next = await getRiotIdStats(riotIdRecordId);
      setResult(next);
    });
  }

  async function copyJson() {
    if (!result?.ok) {
      message.warning("Load stats successfully before copying JSON.");
      return;
    }
    setCopying(true);
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        riotIdRecordId,
        ...result,
      };
      await copyText(JSON.stringify(payload, null, 2));
      message.success("Copied all stats JSON to clipboard.");
    } catch {
      message.error("Failed to copy JSON.");
    } finally {
      setCopying(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per id
  }, [riotIdRecordId]);

  const winPie = useMemo(() => {
    if (!result?.summary) return [];
    return [
      { name: "Wins", value: result.summary.wins, color: WIN_COLOR },
      { name: "Losses", value: result.summary.losses, color: LOSS_COLOR },
    ].filter((entry) => entry.value > 0);
  }, [result]);

  const kdaSeries = useMemo(() => {
    const matches = [...(result?.matches ?? [])].reverse();
    return matches.map((match, index) => ({
      game: `#${index + 1}`,
      kda: match.kda,
      kp: match.killParticipation,
      damage: match.damageToChampions,
      result: match.win ? "W" : "L",
      champion: match.championName,
    }));
  }, [result]);

  const championBars = useMemo(() => {
    return (result?.champions ?? []).slice(0, 8).map((entry) => ({
      champion: entry.championName,
      games: entry.games,
      wins: entry.wins,
      winRate: entry.winRate,
    }));
  }, [result]);

  const damageSeries = useMemo(() => {
    const matches = [...(result?.matches ?? [])].reverse();
    return matches.map((match, index) => ({
      game: `#${index + 1}`,
      damage: match.damageToChampions,
      taken: match.damageTaken,
      cs: match.cs,
      gold: match.goldEarned,
      champion: match.championName,
    }));
  }, [result]);

  const roleBars = useMemo(
    () =>
      (result?.roles ?? []).map((role) => ({
        role: role.label,
        games: role.games,
        winRate: role.winRate,
      })),
    [result],
  );

  const queuePie = useMemo(
    () =>
      (result?.queues ?? []).map((queue, index) => ({
        name: queue.label,
        value: queue.games,
        color: ["#1677ff", "#722ed1", "#13c2c2", "#fa8c16", "#eb2f96"][
          index % 5
        ],
      })),
    [result],
  );

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 16,
          flexWrap: "wrap",
        }}
      >
        <div style={{ color: "var(--muted)" }}>
          Live Riot data for <strong>{riotIdLabel}</strong>
          {result?.summary
            ? ` · last ${result.summary.games} matches`
            : null}
        </div>
        <Space wrap>
          <Button
            icon={<CopyOutlined />}
            onClick={copyJson}
            loading={copying}
            disabled={!result?.ok || pending}
          >
            Copy JSON
          </Button>
          <Button
            icon={<ReloadOutlined />}
            onClick={load}
            loading={pending}
          >
            Refresh
          </Button>
        </Space>
      </div>

      {result && !result.ok ? (
        <Alert type="error" showIcon title={result.message} />
      ) : null}

      {result?.ok ? (
        <Space orientation="vertical" size={24} style={{ width: "100%" }}>
          <Card size="small">
            <div
              style={{
                display: "flex",
                gap: 16,
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              {result.profileIconUrl ? (
                <IconImg
                  src={result.profileIconUrl}
                  alt=""
                  size={72}
                />
              ) : null}
              <div style={{ minWidth: 220, flex: 1 }}>
                <Typography.Title level={4} style={{ margin: 0 }}>
                  {result.riotId}
                </Typography.Title>
                <div style={{ color: "var(--muted)", marginTop: 4 }}>
                  Level {result.summonerLevel ?? "—"} · {result.platformRegion}{" "}
                  · account routing {result.routingRegion}
                </div>
                <div
                  style={{
                    color: "var(--muted)",
                    marginTop: 4,
                    fontSize: 12,
                    wordBreak: "break-all",
                  }}
                >
                  {result.puuid}
                </div>
              </div>
            </div>
          </Card>

          {result.summary ? (
            <Row gutter={[12, 12]}>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Win rate"
                  value={`${result.summary.winRate}%`}
                  hint={`${result.summary.wins}W / ${result.summary.losses}L`}
                />
              </Col>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Avg KDA"
                  value={result.summary.avgKda}
                  hint={`KP ${result.summary.avgKillParticipation}%`}
                />
              </Col>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Avg damage"
                  value={result.summary.avgDamage.toLocaleString()}
                  hint={`Taken ${result.summary.avgDamageTaken.toLocaleString()}`}
                />
              </Col>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Avg CS"
                  value={result.summary.avgCs}
                  hint={`${result.summary.avgCsPerMin}/min`}
                />
              </Col>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Avg vision"
                  value={result.summary.avgVision}
                  hint={`${result.summary.firstBloods} first bloods`}
                />
              </Col>
              <Col xs={12} md={6} lg={4}>
                <StatCard
                  label="Multi-kills"
                  value={result.summary.multiKills}
                  hint={`${result.summary.pentas} pentas`}
                />
              </Col>
            </Row>
          ) : null}

          <div>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>Ranked</h2>
            {(result.leagues ?? []).length === 0 ? (
              <p style={{ color: "var(--muted)" }}>No ranked entries.</p>
            ) : (
              <Row gutter={[12, 12]}>
                {(result.leagues ?? []).map((league) => {
                  const games = league.wins + league.losses;
                  const winRate =
                    games === 0
                      ? 0
                      : Number(((league.wins / games) * 100).toFixed(1));
                  return (
                    <Col
                      xs={24}
                      md={12}
                      key={`${league.queueType}-${league.leagueId}`}
                    >
                      <Card
                        size="small"
                        title={formatQueueType(league.queueType)}
                      >
                        <div style={{ fontSize: 20, fontWeight: 700 }}>
                          {league.tier} {league.rank} · {league.leaguePoints} LP
                        </div>
                        <div style={{ marginTop: 10 }}>
                          <Progress
                            percent={winRate}
                            size="small"
                            status="active"
                          />
                        </div>
                        <div style={{ color: "var(--muted)", marginTop: 6 }}>
                          {league.wins}W / {league.losses}L ({winRate}%)
                          {league.hotStreak ? " · hot streak" : ""}
                          {league.veteran ? " · veteran" : ""}
                          {league.freshBlood ? " · fresh blood" : ""}
                          {league.inactive ? " · inactive" : ""}
                        </div>
                      </Card>
                    </Col>
                  );
                })}
              </Row>
            )}
          </div>

          <div>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>
              Champion mastery
            </h2>
            {(result.masteries ?? []).length === 0 ? (
              <p style={{ color: "var(--muted)" }}>No mastery data.</p>
            ) : (
              <Row gutter={[12, 12]}>
                {(result.masteries ?? []).map((mastery) => (
                  <Col xs={12} sm={8} md={6} lg={4} key={mastery.championId}>
                    <Card size="small" styles={{ body: { padding: 12 } }}>
                      <div
                        style={{
                          display: "flex",
                          gap: 10,
                          alignItems: "center",
                        }}
                      >
                        <IconImg
                          src={championIconUrl(mastery.championName)}
                          alt={mastery.championName}
                          size={40}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {mastery.championName}
                          </div>
                          <div style={{ color: "var(--muted)", fontSize: 12 }}>
                            M{mastery.championLevel} ·{" "}
                            {mastery.championPoints.toLocaleString()} pts
                          </div>
                          <div style={{ color: "var(--muted)", fontSize: 11 }}>
                            {mastery.chestGranted ? "Chest taken" : "Chest up"}
                            {mastery.tokensEarned
                              ? ` · ${mastery.tokensEarned} tokens`
                              : ""}
                          </div>
                        </div>
                      </div>
                    </Card>
                  </Col>
                ))}
              </Row>
            )}
          </div>

          <Row gutter={[12, 12]}>
            <Col xs={24} md={8}>
              <ChartCard title="Recent win / loss">
                <PieChart>
                  <Pie
                    data={winPie}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={2}
                  >
                    {winPie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ChartCard>
            </Col>
            <Col xs={24} md={8}>
              <ChartCard title="Queue mix">
                <PieChart>
                  <Pie
                    data={queuePie}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={85}
                  >
                    {queuePie.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ChartCard>
            </Col>
            <Col xs={24} md={8}>
              <ChartCard title="Roles played">
                <BarChart data={roleBars}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="role" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="games" fill="#1677ff" name="Games" />
                </BarChart>
              </ChartCard>
            </Col>
            <Col xs={24} md={12}>
              <ChartCard title="KDA & kill participation">
                <LineChart data={kdaSeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="game" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" />
                  <Tooltip
                    labelFormatter={(_, payload) => {
                      const point = payload?.[0]?.payload as
                        | { champion?: string; result?: string }
                        | undefined;
                      return point
                        ? `${point.champion ?? ""} (${point.result ?? ""})`
                        : "";
                    }}
                  />
                  <Legend />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="kda"
                    stroke="#1677ff"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    name="KDA"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="kp"
                    stroke="#fa8c16"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    name="KP %"
                  />
                </LineChart>
              </ChartCard>
            </Col>
            <Col xs={24} md={12}>
              <ChartCard title="Most played champions">
                <BarChart
                  data={championBars}
                  layout="vertical"
                  margin={{ left: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis type="category" dataKey="champion" width={90} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="games" fill="#1677ff" name="Games" />
                  <Bar dataKey="wins" fill={WIN_COLOR} name="Wins" />
                </BarChart>
              </ChartCard>
            </Col>
            <Col xs={24}>
              <ChartCard title="Damage dealt vs taken" height={300}>
                <BarChart data={damageSeries}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis dataKey="game" />
                  <YAxis />
                  <Tooltip
                    labelFormatter={(_, payload) => {
                      const point = payload?.[0]?.payload as
                        | { champion?: string }
                        | undefined;
                      return point?.champion ?? "";
                    }}
                  />
                  <Legend />
                  <Bar dataKey="damage" fill="#722ed1" name="Damage dealt" />
                  <Bar dataKey="taken" fill="#ff4d4f" name="Damage taken" />
                  <Bar dataKey="gold" fill="#faad14" name="Gold" />
                </BarChart>
              </ChartCard>
            </Col>
          </Row>

          <div>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>
              Champion performance
            </h2>
            <Table
              rowKey="championName"
              pagination={false}
              dataSource={result.champions ?? []}
              columns={[
                {
                  title: "Champion",
                  dataIndex: "championName",
                  render: (name: string) => (
                    <Space>
                      <IconImg
                        src={championIconUrl(name)}
                        alt={name}
                        size={28}
                      />
                      <span>{name}</span>
                    </Space>
                  ),
                },
                { title: "Games", dataIndex: "games", width: 80 },
                { title: "Wins", dataIndex: "wins", width: 80 },
                {
                  title: "WR",
                  dataIndex: "winRate",
                  width: 80,
                  render: (value: number) => `${value}%`,
                },
                { title: "Avg KDA", dataIndex: "avgKda", width: 90 },
                {
                  title: "Avg dmg",
                  dataIndex: "avgDamage",
                  width: 100,
                  render: (value: number) => value.toLocaleString(),
                },
                { title: "Avg CS", dataIndex: "avgCs", width: 90 },
              ]}
            />
          </div>

          <div>
            <h2 style={{ fontSize: 18, marginBottom: 12 }}>Match history</h2>
            {(result.matches ?? []).length === 0 ? (
              <p style={{ color: "var(--muted)" }}>No recent matches.</p>
            ) : (
              <Table
                rowKey="matchId"
                pagination={false}
                scroll={{ x: 1280 }}
                expandable={{
                  expandedRowRender: (row) => (
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: 16,
                        padding: "4px 0",
                      }}
                    >
                      <div>
                        <div
                          style={{
                            color: "var(--muted)",
                            fontSize: 12,
                            marginBottom: 6,
                          }}
                        >
                          Spells
                        </div>
                        <Space>
                          <IconImg
                            src={summonerSpellMeta(row.spell1Id).url}
                            alt={summonerSpellMeta(row.spell1Id).name}
                            size={28}
                          />
                          <IconImg
                            src={summonerSpellMeta(row.spell2Id).url}
                            alt={summonerSpellMeta(row.spell2Id).name}
                            size={28}
                          />
                        </Space>
                      </div>
                      <div>
                        <div
                          style={{
                            color: "var(--muted)",
                            fontSize: 12,
                            marginBottom: 6,
                          }}
                        >
                          Items
                        </div>
                        <Space wrap>
                          {row.items.map((itemId, index) => (
                            <IconImg
                              key={`${row.matchId}-item-${index}`}
                              src={itemIconUrl(itemId)}
                              alt={itemId ? `Item ${itemId}` : "Empty"}
                              size={28}
                            />
                          ))}
                        </Space>
                      </div>
                      <div style={{ color: "var(--muted)", fontSize: 13 }}>
                        Mitigated {row.damageMitigated.toLocaleString()} · Heal{" "}
                        {row.healing.toLocaleString()} · CC{" "}
                        {row.timeCCingOthers}s · Wards {row.wardsPlaced}/
                        {row.wardsKilled} · Control wards{" "}
                        {row.controlWardsBought} · Turrets {row.turretKills} ·
                        Dragons {row.dragonKills} · Barons {row.baronKills} ·
                        Spree {row.largestKillingSpree} · Multi{" "}
                        {row.largestMultiKill}
                        {row.firstBloodKill ? " · First blood" : ""}
                        {row.pentaKills
                          ? ` · ${row.pentaKills} penta`
                          : row.quadraKills
                            ? ` · ${row.quadraKills} quadra`
                            : row.tripleKills
                              ? ` · ${row.tripleKills} triple`
                              : row.doubleKills
                                ? ` · ${row.doubleKills} double`
                                : ""}
                      </div>
                    </div>
                  ),
                }}
                dataSource={result.matches}
                columns={[
                  {
                    title: "",
                    dataIndex: "championName",
                    width: 48,
                    render: (name: string) => (
                      <IconImg
                        src={championIconUrl(name)}
                        alt={name}
                        size={32}
                      />
                    ),
                  },
                  {
                    title: "Result",
                    dataIndex: "win",
                    width: 80,
                    render: (win: boolean) =>
                      win ? (
                        <Tag color="success">Win</Tag>
                      ) : (
                        <Tag color="error">Loss</Tag>
                      ),
                  },
                  { title: "Champion", dataIndex: "championName", width: 110 },
                  {
                    title: "Role",
                    dataIndex: "teamPosition",
                    width: 90,
                    render: (value: string) => value || "—",
                  },
                  {
                    title: "KDA",
                    width: 130,
                    render: (_, row) =>
                      `${row.kills}/${row.deaths}/${row.assists} (${row.kda})`,
                  },
                  {
                    title: "KP",
                    dataIndex: "killParticipation",
                    width: 70,
                    render: (value: number) => `${value}%`,
                  },
                  {
                    title: "Damage",
                    dataIndex: "damageToChampions",
                    width: 100,
                    render: (value: number) => value.toLocaleString(),
                  },
                  {
                    title: "Taken",
                    dataIndex: "damageTaken",
                    width: 100,
                    render: (value: number) => value.toLocaleString(),
                  },
                  {
                    title: "CS",
                    width: 90,
                    render: (_, row) => `${row.cs} (${row.csPerMin})`,
                  },
                  {
                    title: "Gold",
                    dataIndex: "goldEarned",
                    width: 90,
                    render: (value: number) => value.toLocaleString(),
                  },
                  {
                    title: "Vision",
                    dataIndex: "visionScore",
                    width: 80,
                  },
                  {
                    title: "Duration",
                    dataIndex: "gameDuration",
                    width: 90,
                    render: (value: number) => formatDuration(value),
                  },
                  {
                    title: "Queue",
                    dataIndex: "queueId",
                    width: 120,
                    render: (queueId: number) => formatQueue(queueId),
                  },
                  {
                    title: "When",
                    dataIndex: "gameCreation",
                    render: (value: number) =>
                      new Date(value).toLocaleString(),
                  },
                ]}
              />
            )}
          </div>
        </Space>
      ) : null}

      {!result && pending ? (
        <p style={{ color: "var(--muted)" }}>Loading detailed stats…</p>
      ) : null}
    </div>
  );
}
