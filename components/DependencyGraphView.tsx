"use client";

import { useMemo } from "react";
import { GitBranch, AlertCircle, X } from "lucide-react";
import { extractPrerequisiteCodes } from "@/lib/prerequisites";
import type { Course, PlannedCourse, SemesterSlot } from "@/lib/types";
import { getPlannedItemKey } from "@/lib/types";
import type { CourseDependencyChain, ValidationResult } from "@/lib/validator";
import { UI_TEXT, type Locale } from "@/lib/i18n";

interface DependencyGraphViewProps {
  locale: Locale;
  visibleSemesters: SemesterSlot[];
  plannedCourses: PlannedCourse[];
  courseMap: Map<string, Course>;
  selectedCourseCode: string | null;
  dependencyChain: CourseDependencyChain | null;
  validation: ValidationResult;
  onToggleSelectCourse: (courseCode: string) => void;
  onClearSelectedCourse: () => void;
}

const NODE_W = 192;
const NODE_H = 72;
const COL_GAP = 68;
const ROW_GAP = 16;
const HEADER_H = 38;
const PAD_X = 24;
const PAD_Y = 20;

interface PositionedNode {
  key: string;
  planned: PlannedCourse;
  course: Course;
  semester: SemesterSlot;
  x: number;
  y: number;
}

interface GraphEdge {
  id: string;
  fromCode: string;
  toCode: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: "prereq" | "coreq" | "antireq" | "invalid-order";
}

export function DependencyGraphView({
  locale,
  visibleSemesters,
  plannedCourses,
  courseMap,
  selectedCourseCode,
  dependencyChain,
  validation,
  onToggleSelectCourse,
  onClearSelectedCourse,
}: DependencyGraphViewProps) {
  const t = UI_TEXT[locale];
  const { columns, nodes, edges, canvasWidth, canvasHeight } = useMemo(() => {
    const activeSemesters = visibleSemesters.filter((sem) =>
      plannedCourses.some((p) => p.semesterId === sem.id)
    );

    const nodeList: PositionedNode[] = [];
    const nodeByCode = new Map<string, PositionedNode>();
    let maxRows = 0;

    activeSemesters.forEach((sem, colIdx) => {
      const semItems = plannedCourses.filter((p) => p.semesterId === sem.id);
      maxRows = Math.max(maxRows, semItems.length);
      const colX = PAD_X + colIdx * (NODE_W + COL_GAP);

      semItems.forEach((planned, rowIdx) => {
        const course = courseMap.get(planned.courseCode);
        if (!course) return;
        const pos: PositionedNode = {
          key: getPlannedItemKey(planned),
          planned,
          course,
          semester: sem,
          x: colX,
          y: PAD_Y + HEADER_H + rowIdx * (NODE_H + ROW_GAP),
        };
        nodeList.push(pos);
        if (!course.isPlaceholder) {
          nodeByCode.set(course.code, pos);
        }
      });
    });

    const edgeList: GraphEdge[] = [];
    const seenAntireqPairs = new Set<string>();

    for (const targetNode of nodeList) {
      if (targetNode.course.isPlaceholder) continue;

      // Prerequisite edges
      for (const prereqCode of extractPrerequisiteCodes(
        targetNode.course.prerequisites
      )) {
        const srcNode = nodeByCode.get(prereqCode);
        if (!srcNode) continue;
        const invalidOrder = srcNode.semester.order >= targetNode.semester.order;
        edgeList.push({
          id: `prereq:${prereqCode}->${targetNode.course.code}`,
          fromCode: prereqCode,
          toCode: targetNode.course.code,
          x1: srcNode.x + NODE_W,
          y1: srcNode.y + NODE_H / 2,
          x2: targetNode.x,
          y2: targetNode.y + NODE_H / 2,
          kind: invalidOrder ? "invalid-order" : "prereq",
        });
      }

      // Co-requisite edges
      for (const coreqCode of targetNode.course.corequisites ?? []) {
        const srcNode = nodeByCode.get(coreqCode);
        if (!srcNode) continue;
        const invalidOrder = srcNode.semester.order > targetNode.semester.order;
        edgeList.push({
          id: `coreq:${coreqCode}->${targetNode.course.code}`,
          fromCode: coreqCode,
          toCode: targetNode.course.code,
          x1: srcNode.x + NODE_W,
          y1: srcNode.y + NODE_H / 2,
          x2: targetNode.x,
          y2: targetNode.y + NODE_H / 2,
          kind: invalidOrder ? "invalid-order" : "coreq",
        });
      }

      // Anti-requisite conflict edges
      for (const antiCode of targetNode.course.antirequisites ?? []) {
        const otherNode = nodeByCode.get(antiCode);
        if (!otherNode) continue;
        const pairKey = [targetNode.course.code, antiCode].sort().join("::");
        if (seenAntireqPairs.has(pairKey)) continue;
        seenAntireqPairs.add(pairKey);
        edgeList.push({
          id: `anti:${pairKey}`,
          fromCode: targetNode.course.code,
          toCode: antiCode,
          x1: targetNode.x + NODE_W / 2,
          y1: targetNode.y + NODE_H / 2,
          x2: otherNode.x + NODE_W / 2,
          y2: otherNode.y + NODE_H / 2,
          kind: "antireq",
        });
      }
    }

    const width = Math.max(
      640,
      PAD_X * 2 +
        activeSemesters.length * NODE_W +
        Math.max(0, activeSemesters.length - 1) * COL_GAP
    );
    const height = Math.max(
      280,
      PAD_Y * 2 + HEADER_H + maxRows * (NODE_H + ROW_GAP)
    );

    return {
      columns: activeSemesters,
      nodes: nodeList,
      edges: edgeList,
      canvasWidth: width,
      canvasHeight: height,
    };
  }, [visibleSemesters, plannedCourses, courseMap]);

  const prereqSet = new Set(dependencyChain?.allPrerequisites ?? []);
  const unlockSet = new Set(dependencyChain?.allUnlocks ?? []);
  const coreqSet = new Set(dependencyChain?.corequisites ?? []);
  const antireqSet = new Set(dependencyChain?.antirequisites ?? []);

  if (plannedCourses.length === 0) {
    return (
      <div className="flex min-h-[340px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
        <GitBranch className="h-8 w-8 text-slate-300" />
        <p className="mt-2 text-sm font-semibold text-slate-700">
          {t.dagEmptyTitle}
        </p>
        <p className="mt-1 text-xs text-slate-400">{t.dagEmptyDesc}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Legend Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
            <GitBranch className="h-3.5 w-3.5 text-[#094183]" />
            {t.dagTitle}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="h-0.5 w-4 rounded bg-violet-600" />
            {t.dagPrereq}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="h-0.5 w-4 rounded bg-sky-600" />
            {t.dagCoreq}
          </span>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className="h-0.5 w-4 border-t-2 border-dashed border-rose-600" />
            {t.dagConflict}
          </span>
          <span className="text-[11px] text-slate-400">{t.dagHint}</span>
        </div>

        {selectedCourseCode && (
          <button
            type="button"
            onClick={onClearSelectedCourse}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
          >
            <X className="h-3 w-3" />
            {t.clearSelection} {selectedCourseCode}
          </button>
        )}
      </div>

      {/* Scrollable Graph Canvas */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <div
          className="relative"
          style={{ width: canvasWidth, height: canvasHeight }}
        >
          {/* Semester Column Headers */}
          {columns.map((sem, colIdx) => (
            <div
              key={sem.id}
              style={{
                left: PAD_X + colIdx * (NODE_W + COL_GAP),
                top: PAD_Y,
                width: NODE_W,
              }}
              className="absolute flex items-center justify-between rounded-lg bg-slate-100/90 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700"
            >
              <span>{sem.label}</span>
            </div>
          ))}

          {/* SVG Edges Layer */}
          <svg
            width={canvasWidth}
            height={canvasHeight}
            className="pointer-events-none absolute inset-0"
          >
            <defs>
              <marker
                id="arrow-prereq"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
              </marker>
              <marker
                id="arrow-coreq"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
              <marker
                id="arrow-error"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#e11d48" />
              </marker>
            </defs>

            {edges.map((edge) => {
              const isRelated =
                !selectedCourseCode ||
                edge.fromCode === selectedCourseCode ||
                edge.toCode === selectedCourseCode ||
                (prereqSet.has(edge.fromCode) &&
                  (prereqSet.has(edge.toCode) ||
                    edge.toCode === selectedCourseCode)) ||
                (unlockSet.has(edge.toCode) &&
                  (unlockSet.has(edge.fromCode) ||
                    edge.fromCode === selectedCourseCode));

              const dx = Math.max(40, Math.abs(edge.x2 - edge.x1) * 0.45);
              const d =
                edge.x2 >= edge.x1
                  ? `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`
                  : `M ${edge.x1} ${edge.y1} C ${edge.x1 + 48} ${edge.y1 - 40}, ${edge.x2 - 48} ${edge.y2 - 40}, ${edge.x2} ${edge.y2}`;

              const stroke =
                edge.kind === "antireq" || edge.kind === "invalid-order"
                  ? "#e11d48"
                  : edge.kind === "coreq"
                    ? "#0284c7"
                    : "#7c3aed";

              const markerEnd =
                edge.kind === "antireq"
                  ? undefined
                  : edge.kind === "invalid-order"
                    ? "url(#arrow-error)"
                    : edge.kind === "coreq"
                      ? "url(#arrow-coreq)"
                      : "url(#arrow-prereq)";

              return (
                <path
                  key={edge.id}
                  d={d}
                  fill="none"
                  stroke={stroke}
                  strokeWidth={isRelated ? 2 : 1.25}
                  strokeDasharray={
                    edge.kind === "antireq" || edge.kind === "invalid-order"
                      ? "5 4"
                      : undefined
                  }
                  opacity={isRelated ? 0.85 : 0.14}
                  markerEnd={markerEnd}
                />
              );
            })}
          </svg>

          {/* HTML Course Nodes Layer */}
          {nodes.map((node) => {
            const isPlaceholder = Boolean(node.course.isPlaceholder);
            const hasError = (
              validation.courseIssues[node.course.code] ?? []
            ).some((i) => i.severity === "error");

            const isSelected =
              !isPlaceholder && selectedCourseCode === node.course.code;
            const isAntireq = !isPlaceholder && antireqSet.has(node.course.code);
            const isCoreq = !isPlaceholder && coreqSet.has(node.course.code);
            const isPrereq =
              !isPlaceholder && !isCoreq && prereqSet.has(node.course.code);
            const isUnlock = !isPlaceholder && unlockSet.has(node.course.code);
            const isDimmed =
              selectedCourseCode !== null &&
              !isSelected &&
              !isPrereq &&
              !isCoreq &&
              !isAntireq &&
              !isUnlock;

            let borderStyle = "border-slate-200 bg-white hover:border-slate-300";
            if (isSelected) {
              borderStyle =
                "border-[#094183] bg-white ring-2 ring-[#094183]/30 shadow-sm";
            } else if (isAntireq) {
              borderStyle =
                "border-rose-400 bg-rose-50 ring-2 ring-rose-300/60";
            } else if (isCoreq) {
              borderStyle = "border-sky-400 bg-sky-50 ring-2 ring-sky-300/60";
            } else if (isPrereq) {
              borderStyle =
                "border-violet-400 bg-violet-50 ring-2 ring-violet-300/60";
            } else if (isUnlock) {
              borderStyle =
                "border-emerald-400 bg-emerald-50 ring-2 ring-emerald-300/60";
            } else if (hasError) {
              borderStyle = "border-rose-300 bg-rose-50/70";
            } else if (isPlaceholder) {
              borderStyle = "border-dashed border-slate-300 bg-slate-50/80";
            }

            return (
              <button
                key={node.key}
                type="button"
                onClick={() => {
                  if (!isPlaceholder) {
                    onToggleSelectCourse(node.course.code);
                  }
                }}
                style={{
                  left: node.x,
                  top: node.y,
                  width: NODE_W,
                  height: NODE_H,
                }}
                className={`absolute flex flex-col justify-between rounded-lg border p-2.5 text-left transition-all ${borderStyle} ${
                  isDimmed ? "opacity-35 hover:opacity-80" : ""
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold text-slate-900">
                    {node.course.code}
                  </span>
                  <div className="flex items-center gap-1">
                    {node.course.isCore && (
                      <span className="rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold text-amber-800">
                        {t.coreBadge}
                      </span>
                    )}
                    {hasError && (
                      <AlertCircle className="h-3.5 w-3.5 text-rose-600" />
                    )}
                    <span
                      className={`rounded px-1 py-0.5 text-[9px] font-semibold ${
                        node.course.category === "Science"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      L{node.course.level}
                    </span>
                  </div>
                </div>
                <p className="line-clamp-2 text-[11px] leading-tight text-slate-600">
                  {node.course.name}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
