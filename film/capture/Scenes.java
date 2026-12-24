package org.assemblyengine.studio.capture;

import javax.swing.text.JTextComponent;
import org.assemblyengine.studio.view3d.Camera;

/** What each film shows. */
final class Scenes {
  private Scenes() {}

  static void play(String name, Film film) throws Exception {
    switch (name) {
      case "shore" -> shore(film);
      case "hill" -> hill(film);
      case "teahouse" -> teahouse(film);
      default -> throw new IllegalArgumentException(name);
    }
  }

  /** Opens the teahouse's file with the site pane closed, the world loaded and the hint used up. */
  static void open(Film film, String file, Camera view) throws Exception {
    film.cursor(false);
    var stage = film.stage;
    if (film.walk.first(javax.swing.JTree.class, t -> t.isShowing()) == null) film.walk.shortcut("view.site");
    Thread.sleep(500);
    var tree = stage.siteTree();
    CaptureStage.ask(
        () -> {
          for (int row = 0; row < tree.getRowCount(); row++)
            if (tree.getPathForRow(row).getLastPathComponent().toString().contains(file)) {
              var b = tree.getRowBounds(row);
              tree.setSelectionRow(row);
              return b;
            }
          throw new IllegalStateException("No row " + file);
        });
    var bounds = CaptureStage.ask(() -> tree.getRowBounds(tree.getLeadSelectionRow()));
    film.walk.doubleClick(tree, new java.awt.Point(bounds.x + 30, bounds.y + bounds.height / 2));
    film.walk.shortcut("view.site");
    film.loaded();
    CaptureStage.ask(
        () -> {
          film.view().orbit(.01, 0);
          return null;
        });
    film.camera(view);
  }

  private static JTextComponent editor(Film film) throws Exception {
    JTextComponent best = null;
    for (var text : film.walk.all(JTextComponent.class, t -> t.getClass().getSimpleName().equals("InlineSourceArea"))) best = text;
    if (best == null) throw new IllegalStateException("No editor.");
    return best;
  }

  static String guide(Film film) throws Exception {
    var prompt = film.walk.first(org.assemblyengine.studio.tools.DrawingPrompt.class, shown -> true);
    return prompt == null ? null : CaptureStage.ask(prompt::guidance);
  }

  static javax.swing.AbstractButton tool(Film film, String label) throws Exception {
    return film.walk.first(
        javax.swing.AbstractButton.class,
        b -> label.equals(b.getText()) && b.isEnabled() && !"explore".equals(b.getName()));
  }

  static void caret(Film film, String text) throws Exception {
    var editor = editor(film);
    film.walk.focusOn(editor);
    CaptureStage.ask(() -> {
      editor.setCaretPosition(editor.getText().indexOf(text));
      return null;
    });
  }

  static void settings(Film film) throws Exception {
    for (var a : org.assemblyengine.studio.actions.Actions.all())
      if (a.name().startsWith("Start solves without")) film.walk.action(a.id());
  }

  static void started(Film film) throws Exception {
    for (int i = 0; i < 100; i++) {
      var guide = guide(film);
      if (guide != null && !guide.startsWith("Starting")) return;
      Thread.sleep(100);
    }
    throw new IllegalStateException("The tool never started: " + guide(film));
  }

  static void workLimitOff(Film film) throws Exception {
    film.stage.await("the work limit layer", () -> film.view().hideLayerForFilm("Work limit"));
  }

  static final double[][] HILL = {{54, 158}, {51, 146}, {62, 134}, {76, 124}, {86, 130}, {80, 143}, {67, 154}};

  static java.awt.Point text(Film film, String find, int offset) throws Exception {
    var editor = editor(film);
    return CaptureStage.ask(() -> {
      var at = editor.modelToView2D(editor.getText().lastIndexOf(find) + offset).getBounds();
      return javax.swing.SwingUtilities.convertPoint(editor, at.x + 4, at.y + at.height / 2, film.stage.frame().getRootPane());
    });
  }

  static void steadyCaret(Film film) throws Exception {
    var editor = editor(film);
    CaptureStage.ask(() -> {
      editor.getCaret().setBlinkRate(0);
      return null;
    });
  }

  static final Camera SHORE = Film.cam(98, 67, 100, 336, 19, 60);
  static final Camera WATER = Film.cam(98, 66, 97, 308, 27, 54);
  static final Camera GATE = Film.cam(98, 68, 97, 336, 17, 58);

  /** Film 1: a jetty is written into the design, then stretched until it reaches the gate. */
  private static void teahouse(Film film) throws Exception {
    open(film, "teahouse.ae", SHORE);
    var editor = editor(film);
    steadyCaret(film);
    CaptureStage.ask(() -> {
      editor.setCaretPosition(editor.getDocument().getLength());
      editor.scrollRectToVisible(new java.awt.Rectangle(0, editor.getHeight() - 2, 1, 2));
      return null;
    });
    Thread.sleep(1200);
    film.cursor(true);
    film.place(1010, 520);
    film.roll("teahouse");
    film.hold(.5);
    film.drag(WATER, 3, 120, -34);
    film.hold(.2);
    var end = text(film, "}", 1);
    film.move(new java.awt.Point(end.x + 60, end.y + 20), .9);
    film.click();
    film.hold(.45);
    var tip = film.project(98.5, 65, 98.5);
    film.changed(tip, () -> CaptureStage.ask(() -> {
      editor.setCaretPosition(editor.getDocument().getLength());
      editor.replaceSelection(JETTY);
      return null;
    }));
    film.hold(1.5);
    film.move(film.project(98.5, 65, 100), .8);
    film.hold(.15);
    film.click();
    Thread.sleep(1500);
    film.hold(.8);
    film.move(film.project(98.5, 64.5, 97), .5);
    film.hold(.3);
    film.press();
    film.hold(.1);
    film.move(film.project(98.5, 64.5, 78), 2);
    film.hold(.3);
    film.release(false);
    Thread.sleep(3000);
    film.hold(1.6);
    film.move(film.project(116, 64, 84), .7);
    film.click();
    Thread.sleep(1000);
    film.hold(.2);
    film.drag(GATE, 3.4, 110, 30);
    film.hold(1.8);
    film.cut();
  }

  private static final String JETTY =
      """

      cells jetty {
        box = { min = [96, 64, 97] max = [100, 64, 103] }
        block = "minecraft:spruce_planks"
      }
      """;

  static javax.swing.AbstractButton button(Film film, String starts) throws Exception {
    return film.walk.first(javax.swing.AbstractButton.class, b -> b.getText() != null && b.getText().startsWith(starts));
  }

  static void press(Film film, String starts, double travel) throws Exception {
    film.until(starts, () -> button(film, starts) != null);
    film.move(film.at(button(film, starts), .5, .5), travel);
    film.hold(.15);
    film.click();
  }

  /** Draws, waiting for each point to be taken before the next. */
  static void outline(Film film, double[][] points, double top, double travel) throws Exception {
    for (var p : points) {
      film.move(film.project(p[0] + .5, top, p[1] + .5), travel);
      film.hold(.08);
      film.click();
      Thread.sleep(400);
      film.hold(.12);
    }
  }

  static void solved(Film film) throws Exception {
    press(film, "Solve", .7);
    film.hold(.9);
    film.until("the solve", () -> button(film, "Accept") != null);
    Thread.sleep(2500);
  }

  /** The pointer clicks the comment on the first line, so nothing stays selected. */
  static void deselect(Film film, double travel) throws Exception {
    var editor = editor(film);
    var at = CaptureStage.ask(() -> {
      var r = editor.modelToView2D(14).getBounds();
      return javax.swing.SwingUtilities.convertPoint(editor, r.x, r.y + r.height / 2, film.stage.frame().getRootPane());
    });
    film.move(at, travel);
    film.click();
    Thread.sleep(1200);
  }

  static final Camera SLOPE = Film.cam(163, 69, 96, 285, 30, 54);
  static final Camera SLOPE_NEAR = Film.cam(163, 69, 95, 305, 27, 44);

  /** Film 3: a pad is drawn on the slope, solved, compared and accepted. */
  private static void shore(Film film) throws Exception {
    open(film, "shore.ae", SLOPE);
    settings(film);
    steadyCaret(film);
    caret(film, "east_shore {");
    Thread.sleep(1500);
    workLimitOff(film);
    film.cursor(true);
    film.place(930, 560);
    film.roll("shore");
    film.hold(.6);
    film.move(film.at(tool(film, "Pad"), .5, .5), .8);
    film.click();
    started(film);
    film.hold(.2);
    outline(film, new double[][] {{154, 88}, {165, 100}}, 69, .8);
    film.move(film.project(173.5, 73, 92.5), .7);
    film.hold(.3);
    film.click();
    Thread.sleep(800);
    if (guide(film) != null) film.walk.key("ENTER");
    Thread.sleep(2500);
    film.hold(1);
    solved(film);
    film.hold(.4);
    deselect(film, .6);
    film.glide(SLOPE_NEAR, 1.5);
    film.hold(.7);
    press(film, "Accept", .8);
    film.hold(.4);
    film.until("the ground", () -> button(film, "Undo Accept") != null);
    Thread.sleep(4000);
    film.hold(.5);
    makePlan(film, .9);
    film.walk.action("scene.toggle-highlight");
    film.camera(SLOPE_NEAR);
    Thread.sleep(2000);
    film.hold(1.1);
    hideSide(film, 214);
    film.camera(SLOPE_NEAR);
    film.hold(.2);
    press(film, "Split", .6);
    Thread.sleep(1500);
    film.hold(.4);
    var line = film.walk.first(javax.swing.JComponent.class, c -> c.getClass().getSimpleName().equals("SplitDivider"));
    var middle = film.at(line, .5, .5);
    film.move(middle, .5);
    film.press();
    film.move(new java.awt.Point(middle.x + 300, middle.y), 1.3);
    film.hold(.2);
    film.move(new java.awt.Point(middle.x - 225, middle.y), 1.9);
    film.release(false);
    film.hold(1.3);
    film.cut();
  }

  /** Clicks the lit button of the left rail, which closes its pane. */
  static void hideSide(Film film, int y) throws Exception {
    film.move(new java.awt.Point(20, y), .7);
    film.click();
    Thread.sleep(1500);
  }

  static final Camera MEADOW = Film.cam(68, 67, 134, 212, 31, 72);

  /** Film 2: an outline on the meadow becomes a ridge beside the lake. */
  private static final double PREVIEW = 564, SOURCE = 0;

  private static void hill(Film film) throws Exception {
    open(film, "meadow.ae", MEADOW);
    settings(film);
    steadyCaret(film);
    caret(film, "meadow {");
    Thread.sleep(1500);
    workLimitOff(film);
    film.square(PREVIEW);
    film.cursor(true);
    film.place(960, 560);
    film.roll("hill");
    film.hold(.5);
    film.move(film.at(tool(film, "Landform"), .5, .5), .7);
    film.click();
    started(film);
    film.hold(.1);
    outline(film, HILL, 67, .26);
    film.walk.key("ENTER");
    Thread.sleep(2500);
    film.hold(.5);
    film.aim(SOURCE);
    film.move(text(film, "height = ", 9), 1.1);
    film.doubleClick();
    film.hold(.25);
    film.walk.type("8");
    Thread.sleep(1500);
    film.hold(.6);
    film.move(text(film, "earthwork meadow", 12), .5);
    film.click();
    Thread.sleep(1800);
    film.hold(.1);
    solved(film);
    film.aim(PREVIEW);
    film.hold(1.9);
    film.aim(SOURCE);
    press(film, "Accept", 1);
    film.hold(.2);
    film.until("the ground", () -> button(film, "Undo Accept") != null);
    Thread.sleep(5000);
    hideSide(film, 175);
    deselect(film, .5);
    film.camera(MEADOW);
    film.aim(PREVIEW);
    film.hold(.5);
    film.move(new java.awt.Point(1080, 520), .5);
    film.drag(Film.cam(69, 69, 138, 244, 15, 50), 3.2, 80, -20);
    film.hold(1.1);
    film.cut();
  }

  /** The dialog is a window of its own, which the film does not show, so it is confirmed between frames. */
  static void makePlan(Film film, double travel) throws Exception {
    press(film, "Create plan…", travel);
    film.hold(.3);
    var ok = new javax.swing.AbstractButton[1];
    film.until("the plan dialog", () -> (ok[0] = film.walk.first(javax.swing.AbstractButton.class, b -> "Create plan".equals(b.getText()) && b.isEnabled())) != null);
    Thread.sleep(500);
    film.walk.click(ok[0], new java.awt.Point(ok[0].getWidth() / 2, ok[0].getHeight() / 2));
    film.until("the plan", () -> CaptureStage.ask(() -> {
      for (var a : org.assemblyengine.studio.actions.Actions.all()) if (a.id().equals("scene.show-split")) return true;
      return false;
    }));
    Thread.sleep(12000);
  }


}
