import { ActionPanel, Action, List, showToast, Toast, Icon } from "@raycast/api";
import { useState, useEffect } from "react";
import CanvasAPI, { Grade } from "./canvas-api";

function getGradeIcon(grade: string): Icon {
  if (grade === "A" || grade === "A-" || grade === "A+") return Icon.Star;
  if (grade === "B" || grade === "B-" || grade === "B+") return Icon.Checkmark;
  if (grade === "C" || grade === "C-" || grade === "C+") return Icon.ExclamationMark;
  if (grade === "D" || grade === "D-" || grade === "D+") return Icon.Warning;
  if (grade === "F") return Icon.Xmark;
  return Icon.Document; // Default icon for numeric grades or N/A
}

function getGradeSummary(grades: Grade[]): string {
  if (grades.length === 0) return "No course grades available";
  
  const totalScore = grades.reduce((sum, grade) => sum + grade.score, 0);
  const averageScore = totalScore / grades.length;
  
  return `Average: ${averageScore.toFixed(1)}%`;
}

export default function Command() {
  const [grades, setGrades] = useState<Grade[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadGrades();
  }, []);

  async function loadGrades() {
    try {
      const api = new CanvasAPI();
      
      // Load course grades
      const gradesData = await api.getGrades();
      setGrades(gradesData);

      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setIsLoading(false);
      showToast({
        style: Toast.Style.Failure,
        title: "Failed to load grades",
        message: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  if (error) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.ExclamationMark}
          title="Configuration Error"
          description={error}
        />
      </List>
    );
  }

  return (
    <List isLoading={isLoading}>
      <List.Section title="📊 Course Grades" subtitle={`${grades.length} courses with grades`}>
        {grades.length > 0 && (
          <List.Item
            title="📈 Grade Summary"
            subtitle={`${getGradeSummary(grades)}`}
            icon={Icon.BarChart}
            accessories={[
              { text: `${grades.length} courses` }
            ]}
          />
        )}
        {grades.length > 0 ? (
          grades.map((grade) => (
            <List.Item
              key={grade.id}
              title={grade.course_name}
              subtitle={`Grade: ${grade.grade !== "N/A" ? grade.grade : `${grade.score}%`}`}
              accessories={[
                { text: grade.grade !== "N/A" ? grade.grade : `${grade.score}%` },
                { text: "Course Grade" }
              ]}
              icon={getGradeIcon(grade.grade)}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser
                    title="Open Course"
                    url={new CanvasAPI().getCourseGradesUrl(grade.course_id)}
                  />
                  <Action.CopyToClipboard
                    title="Copy Grade"
                    content={`${grade.course_name}: ${grade.grade !== "N/A" ? grade.grade : `${grade.score}%`}`}
                  />
                </ActionPanel>
              }
            />
          ))
        ) : (
          <List.Item
            title="No grades available yet"
            subtitle="Grades will appear here as they become available"
            icon={Icon.Info}
          />
        )}
      </List.Section>
    </List>
  );
}
