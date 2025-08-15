import { ActionPanel, Action, List, showToast, Toast, Icon, Cache } from "@raycast/api";
import { useState, useEffect } from "react";
import CanvasAPI, { Course, Assignment } from "./canvas-api";

interface CourseAssignments {
  course: Course;
  nextDue: Assignment | null;
  lastCompleted: Assignment | null;
}

export default function Command() {
  const [courseAssignments, setCourseAssignments] = useState<CourseAssignments[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cache configuration
  const ASSIGNMENTS_CACHE_KEY = "canvas_assignments";
  const ASSIGNMENTS_CACHE_TTL = 1000 * 60 * 10; // 10 minutes
  const cache = new Cache();

  useEffect(() => {
    loadAssignments();
  }, []);

  async function getCachedAssignments(): Promise<CourseAssignments[] | null> {
    try {
      if (!cache.has(ASSIGNMENTS_CACHE_KEY)) {
        return null;
      }
      
      const cached = cache.get(ASSIGNMENTS_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed.timestamp && Date.now() - parsed.timestamp < ASSIGNMENTS_CACHE_TTL) {
          return parsed.data;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function setCachedAssignments(data: CourseAssignments[]): Promise<void> {
    try {
      const cacheData = {
        data: data,
        timestamp: Date.now()
      };
      cache.set(ASSIGNMENTS_CACHE_KEY, JSON.stringify(cacheData));
    } catch (error) {
      console.warn('Failed to cache assignments:', error);
    }
  }

  async function loadAssignments() {
    try {
      // Try to load from cache first
      const cachedAssignments = await getCachedAssignments();
      if (cachedAssignments) {
        setCourseAssignments(cachedAssignments);
        setIsLoading(false);
        
        showToast({
          style: Toast.Style.Success,
          title: "Assignments Loaded",
          message: "Showing cached data (refreshing in background)",
        });
        
        refreshAssignmentsInBackground();
        return;
      }

      // No cache, load fresh data
      const api = new CanvasAPI();
      const courses = await api.getCourses();
      const assignmentsData: CourseAssignments[] = [];

      for (const course of courses) {
        try {
          // Get assignments for this course
          const assignments = await api.getAssignments(course.id);
          
          // Find next due assignment (not submitted, due in future)
          const futureAssignments = assignments.filter(a => 
            a.due_at && new Date(a.due_at) > new Date()
          ).sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
          
          const nextDue = futureAssignments.length > 0 ? futureAssignments[0] : null;

          // Find last completed assignment (submitted, most recent)
          const completedAssignments = assignments.filter(a => 
            a.submission && a.submission.submitted_at
          ).sort((a, b) => 
            new Date(b.submission!.submitted_at!).getTime() - new Date(a.submission!.submitted_at!).getTime()
          );
          
          const lastCompleted = completedAssignments.length > 0 ? completedAssignments[0] : null;

          assignmentsData.push({
            course,
            nextDue,
            lastCompleted
          });
        } catch (error) {
          console.warn(`Failed to load assignments for course ${course.name}:`, error);
          // Add course with no assignment data
          assignmentsData.push({
            course,
            nextDue: null,
            lastCompleted: null
          });
        }
      }

      setCourseAssignments(assignmentsData);
      await setCachedAssignments(assignmentsData);
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setIsLoading(false);
      showToast({
        style: Toast.Style.Failure,
        title: "Failed to load assignments",
        message: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  async function refreshAssignmentsInBackground() {
    try {
      cache.remove(ASSIGNMENTS_CACHE_KEY);
      
      const api = new CanvasAPI();
      const courses = await api.getCourses();
      const assignmentsData: CourseAssignments[] = [];

      for (const course of courses) {
        try {
          const assignments = await api.getAssignments(course.id);
          
          const futureAssignments = assignments.filter(a => 
            a.due_at && new Date(a.due_at) > new Date()
          ).sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
          
          const nextDue = futureAssignments.length > 0 ? futureAssignments[0] : null;

          const completedAssignments = assignments.filter(a => 
            a.submission && a.submission.submitted_at
          ).sort((a, b) => 
            new Date(b.submission!.submitted_at!).getTime() - new Date(a.submission!.submitted_at!).getTime()
          );
          
          const lastCompleted = completedAssignments.length > 0 ? completedAssignments[0] : null;

          assignmentsData.push({
            course,
            nextDue,
            lastCompleted
          });
        } catch (error) {
          console.warn(`Failed to load assignments for course ${course.name}:`, error);
          assignmentsData.push({
            course,
            nextDue: null,
            lastCompleted: null
          });
        }
      }

      setCourseAssignments(assignmentsData);
      await setCachedAssignments(assignmentsData);
      
      showToast({
        style: Toast.Style.Success,
        title: "Assignments Updated",
        message: "Fresh data loaded from Canvas",
      });
    } catch (error) {
      console.warn('Background refresh failed:', error);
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
            title="Refresh Assignments"
            icon={Icon.ArrowClockwise}
            onAction={refreshAssignmentsInBackground}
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
      <List.Section title="⏰ Next Due Assignments" subtitle="Upcoming work">
        {courseAssignments
          .filter(ca => ca.nextDue)
          .map((courseData) => (
            <List.Item
              key={`next-${courseData.course.id}`}
              title={courseData.nextDue!.name}
              subtitle={`${courseData.course.name} • Due: ${new Date(courseData.nextDue!.due_at).toLocaleDateString()}`}
              accessories={[
                { text: `${courseData.nextDue!.points_possible} points` },
                { date: new Date(courseData.nextDue!.due_at) }
              ]}
              icon={Icon.Clock}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser
                    title="Open Assignment"
                    url={new CanvasAPI().getAssignmentUrl(courseData.nextDue!.id)}
                  />
                  <Action.OpenInBrowser
                    title="Open Course"
                    url={new CanvasAPI().getCourseUrl(courseData.course.id)}
                  />
                  <Action.CopyToClipboard
                    title="Copy Assignment Info"
                    content={`${courseData.nextDue!.name} - ${courseData.course.name} - Due: ${new Date(courseData.nextDue!.due_at).toLocaleDateString()}`}
                  />
                </ActionPanel>
              }
            />
          ))}
        {courseAssignments.filter(ca => ca.nextDue).length === 0 && (
          <List.Item
            title="No upcoming assignments"
            subtitle="All caught up!"
            icon={Icon.Checkmark}
          />
        )}
      </List.Section>

      <List.Section title="✅ Recently Completed" subtitle="Last submissions">
        {courseAssignments
          .filter(ca => ca.lastCompleted)
          .map((courseData) => (
            <List.Item
              key={`completed-${courseData.course.id}`}
              title={courseData.lastCompleted!.name}
              subtitle={`${courseData.course.name} • Submitted: ${new Date(courseData.lastCompleted!.submission!.submitted_at!).toLocaleDateString()}`}
              accessories={[
                { text: `${courseData.lastCompleted!.points_possible} points` },
                { date: new Date(courseData.lastCompleted!.submission!.submitted_at!) }
              ]}
              icon={Icon.Checkmark}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser
                    title="Open Assignment"
                    url={new CanvasAPI().getAssignmentUrl(courseData.lastCompleted!.id)}
                  />
                  <Action.OpenInBrowser
                    title="Open Course"
                    url={new CanvasAPI().getCourseUrl(courseData.course.id)}
                  />
                  <Action.CopyToClipboard
                    title="Copy Assignment Info"
                    content={`${courseData.lastCompleted!.name} - ${courseData.course.name} - Submitted: ${new Date(courseData.lastCompleted!.submission!.submitted_at!).toLocaleDateString()}`}
                  />
                </ActionPanel>
              }
            />
          ))}
        {courseAssignments.filter(ca => ca.lastCompleted).length === 0 && (
          <List.Item
            title="No completed assignments yet"
            subtitle="Start working on your first assignment"
            icon={Icon.Info}
          />
        )}
      </List.Section>

      <List.Section title="📊 Assignment Statistics" subtitle="Workload overview by course">
        {courseAssignments.map((courseData) => {
          // Calculate statistics for this course
          const hasNextDue = courseData.nextDue !== null;
          const hasCompleted = courseData.lastCompleted !== null;
          const status = hasNextDue ? "🟡 Has upcoming work" : "🟢 All caught up";
          
          return (
            <List.Item
              key={courseData.course.id}
              title={`${courseData.course.name} →`}
              subtitle={`${courseData.course.course_code} • ${status} • Press Enter to view assignments`}
              accessories={[
                { text: hasNextDue ? "⏰ Due soon" : "✅ Up to date" },
                { text: hasCompleted ? "📝 Has submissions" : "🆕 No submissions yet" }
              ]}
              icon={hasNextDue ? Icon.Clock : Icon.Checkmark}
              actions={
                <ActionPanel>
                  <Action.OpenInBrowser
                    title="Open Course Assignments"
                    url={new CanvasAPI().getCourseAssignmentsUrl(courseData.course.id)}
                    shortcut={{ modifiers: ["cmd"], key: "enter" }}
                  />
                  <Action.OpenInBrowser
                    title="Open Course"
                    url={new CanvasAPI().getCourseUrl(courseData.course.id)}
                  />
                  <Action.CopyToClipboard
                    title="Copy Course Stats"
                    content={`${courseData.course.name}: ${status}${hasNextDue ? ` - Next due: ${courseData.nextDue!.name}` : ''}${hasCompleted ? ` - Last completed: ${courseData.lastCompleted!.name}` : ''}`}
                  />
                </ActionPanel>
              }
            />
          );
        })}
      </List.Section>
      
    </List>

    
  );
}
