import { ActionPanel, Action, List, showToast, Toast, Icon, Form, Cache } from "@raycast/api";
import { useState, useEffect } from "react";
import CanvasAPI, { Course } from "./canvas-api";

interface CourseNicknameFormProps {
  courseId: number;
  currentName: string;
  onSetNickname: (courseId: number, currentName: string, nickname: string) => Promise<void>;
}

function CourseNicknameForm({ courseId, currentName, onSetNickname }: CourseNicknameFormProps) {
  const [nickname, setNickname] = useState(currentName);

  async function handleSubmit(values: { nickname: string }) {
    await onSetNickname(courseId, currentName, values.nickname);
  }

  return (
    <Form
      actions={
        <ActionPanel>
          <Action.SubmitForm
            title="Set Course Nickname"
            onSubmit={handleSubmit}
            icon={Icon.Pencil}
          />
        </ActionPanel>
      }
    >
      <Form.TextField
        id="nickname"
        title="Course Nickname"
        placeholder="Enter course nickname"
        value={nickname}
        onChange={setNickname}
      />
      <Form.Description text={`Current name: "${currentName}"`} />
      <Form.Description text="This sets a personal nickname for the course that only you can see." />
    </Form>
  );
}

export default function Command() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cache configuration
  const COURSES_CACHE_KEY = "canvas_courses";
  const COURSES_CACHE_TTL = 1000 * 60 * 15; // 15 minutes
  const cache = new Cache();

  async function setCourseNickname(courseId: number, currentName: string, nickname: string) {
    try {
      const api = new CanvasAPI();
      await api.setCourseNickname(courseId, nickname);
      
      // Update the local state to reflect the change
      const updatedCourses = courses.map(course => 
        course.id === courseId 
          ? { ...course, name: nickname }
          : course
      );
      setCourses(updatedCourses);
      
      // Update the cache with the new data
      await setCachedCourses(updatedCourses);

      showToast({
        style: Toast.Style.Success,
        title: "Course Nickname Set",
        message: `"${currentName}" nickname set to "${nickname}"`
      });
    } catch (err) {
      showToast({
        style: Toast.Style.Failure,
        title: "Failed to Set Course Nickname",
        message: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  useEffect(() => {
    loadCanvasData();
  }, []);

  async function getCachedCourses(): Promise<Course[] | null> {
    try {
      // Check if cache exists first
      if (!cache.has(COURSES_CACHE_KEY)) {
        return null;
      }
      
      const cached = cache.get(COURSES_CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        // Check if cache is still valid
        if (parsed.timestamp && Date.now() - parsed.timestamp < COURSES_CACHE_TTL) {
          return parsed.data;
        }
      }
      return null;
    } catch {
      return null;
    }
  }

  async function setCachedCourses(coursesData: Course[]): Promise<void> {
    try {
      const cacheData = {
        data: coursesData,
        timestamp: Date.now()
      };
      cache.set(COURSES_CACHE_KEY, JSON.stringify(cacheData));
    } catch (error) {
      console.warn('Failed to cache courses:', error);
    }
  }

  async function loadCanvasData() {
    try {
      // Try to load from cache first
      const cachedCourses = await getCachedCourses();
      if (cachedCourses) {
        setCourses(cachedCourses);
        setIsLoading(false);
        
        // Show a subtle indicator that data is from cache
        showToast({
          style: Toast.Style.Success,
          title: "Courses Loaded",
          message: "Showing cached data (refreshing in background)",
        });
        
        // Refresh in background
        refreshCoursesInBackground();
        return;
      }

      // No cache, load fresh data
      const api = new CanvasAPI();
      const coursesData = await api.getCourses();
      
      setCourses(coursesData);
      await setCachedCourses(coursesData);
      setIsLoading(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setIsLoading(false);
      showToast({
        style: Toast.Style.Failure,
        title: "Failed to load Canvas data",
        message: err instanceof Error ? err.message : 'Unknown error'
      });
    }
  }

  async function refreshCoursesInBackground() {
    try {
      // Clear existing cache to force fresh data
      cache.remove(COURSES_CACHE_KEY);
      
      const api = new CanvasAPI();
      const coursesData = await api.getCourses();
      
      setCourses(coursesData);
      await setCachedCourses(coursesData);
      
      showToast({
        style: Toast.Style.Success,
        title: "Courses Updated",
        message: "Fresh data loaded from Canvas",
      });
    } catch (error) {
      console.warn('Background refresh failed:', error);
      // Don't show error to user for background refresh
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
            title="Refresh Courses"
            icon={Icon.ArrowClockwise}
            onAction={refreshCoursesInBackground}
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
      <List.Section title="📚 My Courses" subtitle={`${courses.length} active courses`}>
        {courses.map((course) => (
          <List.Item
            key={course.id}
            title={course.name}
            subtitle={course.course_code}
            accessories={[
              { text: course.enrollment_state },
              { date: new Date(course.start_at) }
            ]}
                          actions={
                <ActionPanel>
                  <Action.OpenInBrowser
                    title="Open Course Home"
                    url={new CanvasAPI().getCourseUrl(course.id)}
                    shortcut={{ modifiers: ["cmd"], key: "enter" }}
                  />
                  <Action.OpenInBrowser
                    title="Open Modules"
                    url={new CanvasAPI().getCourseModulesUrl(course.id)}
                    icon={Icon.List}
                    shortcut={{ modifiers: ["cmd"], key: "m" }}
                  />
                  <Action.OpenInBrowser
                    title="Open Assignments"
                    url={new CanvasAPI().getCourseAssignmentsUrl(course.id)}
                    icon={Icon.Document}
                    shortcut={{ modifiers: ["cmd"], key: "a" }}
                  />
                  <Action.OpenInBrowser
                    title="Open Grades"
                    url={new CanvasAPI().getCourseGradesUrl(course.id)}
                    icon={Icon.Star}
                    shortcut={{ modifiers: ["cmd"], key: "g" }}
                  />
                  <Action.OpenInBrowser
                    title="Open Files"
                    url={new CanvasAPI().getCourseFilesUrl(course.id)}
                    icon={Icon.Folder}
                    shortcut={{ modifiers: ["cmd"], key: "f" }}
                  />
                  <Action.CopyToClipboard
                    title="Copy Course Code"
                    content={course.course_code}
                    shortcut={{ modifiers: ["cmd"], key: "c" }}
                  />
                  <Action.Push
                    title="Set Course Nickname"
                    icon={Icon.Pencil}
                    shortcut={{ modifiers: ["cmd"], key: "n" }}
                    target={
                      <CourseNicknameForm 
                        courseId={course.id}
                        currentName={course.name}
                        onSetNickname={setCourseNickname}
                      />
                    }
                  />
                </ActionPanel>
              }
          />
        ))}
      </List.Section>
    </List>
  );
}
