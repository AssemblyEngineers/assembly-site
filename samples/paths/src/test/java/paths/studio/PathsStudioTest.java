package paths.studio;

import static org.junit.jupiter.api.Assertions.*;

import java.awt.Container;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import javax.swing.JTextField;
import javax.swing.SwingUtilities;
import org.assemblyengine.studio.api.*;
import org.assemblyengine.studio.testkit.*;
import org.junit.jupiter.api.*;

class PathsStudioTest {
  private static final String GARDEN =
      """
      path east_west {
        at = { min = [1, -60, 6] max = [14, -60, 8] }
      }

      path north_south {
        at = { min = [6, -60, 1] max = [8, -60, 14] }
      }
      """;

  private final FakeStudioContext studio =
      new FakeStudioContext("dark", Map.of("garden.ae", GARDEN));
  private final PathsStudio module = new PathsStudio();

  @BeforeEach
  void start() throws Exception {
    SwingUtilities.invokeAndWait(() -> module.start(studio));
  }

  @AfterEach
  void close() throws Exception {
    SwingUtilities.invokeAndWait(() -> {
      module.close();
      studio.close();
    });
  }

  private static void select(FakeStudioContext studio, String name) throws Exception {
    var path = new Workspace.Element(name, Optional.of("garden.ae"));
    SwingUtilities.invokeAndWait(() -> studio.select(new Workspace.Selected(List.of(path))));
    studio.runBackgroundTasks();
  }

  @Test
  void showsTheCrossing() throws Exception {
    select(studio, "east_west");
    SwingUtilities.invokeAndWait(() -> {
      assertEquals("Crossings of east_west", studio.readOverlay("crossings").caption());

      studio.pickOverlayItem("crossings", "Show the crossing with north_south");
      assertEquals(new Workspace.Point(7.5, -60, 7.5), studio.camera().current().target());
    });
  }

  @Test
  void solvesOnlyWithASelection() throws Exception {
    SwingUtilities.invokeAndWait(() ->
        assertEquals(Optional.of("Select one path first."), studio.runAction("solve")));
    select(studio, "east_west");
    SwingUtilities.invokeAndWait(() -> assertEquals(Optional.empty(), studio.runAction("solve")));
  }

  @Test
  void asksForANameBeforeTheSurvey() throws Exception {
    select(studio, "east_west");
    SwingUtilities.invokeAndWait(() -> studio.runAction("find-path"));
    SwingUtilities.invokeAndWait(() -> {
      var question = studio.openQuestion().orElseThrow();
      var name = nameField(question.content());

      name.setText("north_south");
      assertThrows(AssertionError.class, studio::confirmQuestion);

      name.setText("old_road");
      studio.confirmQuestion();
      assertEquals(1, studio.startedSurveys().size());
    });
  }

  private static JTextField nameField(Container content) {
    for (var child : content.getComponents()) {
      if (child instanceof JTextField field) return field;
      if (child instanceof Container inner && nameField(inner) != null) return nameField(inner);
    }
    return null;
  }

  @Test
  void closesCleanly() {
    StudioModuleChecks.assertClosesCleanly(new PathsStudio());
  }

  @Test
  void usesStudiosColors() throws Exception {
    TokenLint.assertUsesTokens(Path.of("src/studio/java"));
  }
}
