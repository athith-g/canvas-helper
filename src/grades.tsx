import { ActionPanel, Action, List, showToast, Toast, Icon, Cache } from "@raycast/api";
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

  // Cache configuration
  const GRADES_CACHE_KEY = "canvas_grades";
  const GRADES_CACHE_TTL = 1000 * 60 * 5; // 5 minutes
  const cache = new Cache();

  useEffect(() => {
    loadGrades();
  }, []);

  async function getCachedGrades(): Promise<Grade[] | null> {
    try {
      // Check if cache exists first
      if (!cache.has(GRADES_CACHE_KEY)) {
        return null;
      }
      
      const cached = cache.get(GRADES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Check if cache is still valid
        if (parsed.timestamp && Date.now() - parsed.timestamp < GRADES_CACHE_TTL) {
          return parsed.data;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function setCachedGrades(gradesData: Grade[]): Promise<void> {
    try {
      const cacheData = {
        data: gradesData,
        timestamp: Date.now()
      };
      cache.set(GRADES_CACHE_KEY, JSON.stringify(cacheData));
    } catch (error) {
      console.warn('Failed to cache grades:', error);
    }
  }

  async function refreshGradesInBackground() {
    try {
      // Clear existing cache to force fresh data
      cache.remove(GRADES_CACHE_KEY);
      
      const api = new CanvasAPI();
      const gradesData = await api.getGrades();
      
      setGrades(gradesData);
      await setCachedGrades(gradesData);
      
      showToast({
        style: Toast.Style.Success,
        title: "Grades Updated",
        message: "Fresh data loaded from Canvas",
      });
    } catch (error) {
      console.warn('Background refresh failed:', error);
      // Don't show error to user for background refresh
    }
  }

  async function loadGrades() {
    try {
      // Try to load from cache first
      const cachedGrades = await getCachedGrades();
      if (cachedGrades) {
        setGrades(cachedGrades);
        setIsLoading(false);
        
        // Show a subtle indicator that data is from cache
        showToast({
          style: Toast.Style.Success,
          title: "Grades Loaded",
          message: "Showing cached data (refreshing in background)",
        });
        
        // Refresh in background
        refreshGradesInBackground();
        return;
      }

      // No cache, load fresh data
      const api = new CanvasAPI();
      const gradesData = await api.getGrades();
      
      setGrades(gradesData);
      await setCachedGrades(gradesData);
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
    <List 
      isLoading={isLoading}
      actions={
        <ActionPanel>
          <Action
            title="Refresh Grades"
            icon={Icon.ArrowClockwise}
            onAction={refreshGradesInBackground}
          />
          <Action
            title="Clear Cache"
            icon={Icon.Trash}
            onAction={() => {
              cache.clear();
              showToast({
                style: Toast.Style.Success,
                title: "Cache Cleared",
                message: "All cached data has been removed"
              });
            }}
          />
        </ActionPanel>
      }
    >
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
