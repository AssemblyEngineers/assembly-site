package paths.studio;

import java.awt.BorderLayout;
import java.awt.GridLayout;
import java.util.List;
import java.util.Optional;
import javax.swing.BorderFactory;
import javax.swing.JComponent;
import javax.swing.JLabel;
import javax.swing.JPanel;
import org.assemblyengine.studio.api.*;

/** The pane, the Inspector section, and the toolbar. */
final class Panel {
  private final StudioContext context;
  private final Garden garden;
  private final JPanel rows = new JPanel(new GridLayout(0, 1));
  private final JLabel status = new JLabel(" ");
  private final Controls.NumberField height;
  private final JComponent heightRow;

  Panel(StudioContext context, Garden garden) {
    this.context = context;
    this.garden = garden;
    height = context.controls().number("Height", 0, "Y");
    height.setRange(-64, 319);
    height.onCommit(this::proposeHeight);
    heightRow = context.controls().row("Height", height.component()).component();
  }

  void register(List<Registration> registrations) {
    registrations.add(
        context.pane(new Contributions.Pane("paths", "Paths", "right", this::pane)));
    registrations.add(
        context.inspector(new Contributions.InspectorSection("height", "Path", this::height)));
    registrations.add(
        context.action(
            new Contributions.Action(
                "show-path",
                "Show path",
                "Move the camera above the selected path.",
                Optional.of("fit"),
                Optional.of("primary alt shift P"),
                this::whyNot,
                this::showPath)));
    registrations.add(
        context.toolbar(
            new Contributions.ToolbarGroup("paths-tools", "Paths", List.of("show-path", "solve"))));
    registrations.add(context.tokens().listen(this::refresh));
    garden.listen(this::refresh);
    refresh();
  }

  JComponent height() {
    return heightRow;
  }

  private JComponent pane() {
    var pane = new JPanel(new BorderLayout());
    pane.setOpaque(false);
    pane.add(rows, BorderLayout.NORTH);
    pane.add(status, BorderLayout.SOUTH);
    return pane;
  }

  void status(String text) {
    status.setText(text);
  }

  private Optional<String> whyNot() {
    return garden.selected().isPresent() ? Optional.empty() : Optional.of("Select one path first.");
  }

  private void showPath() {
    var box = garden.selected().orElseThrow().box();
    double x = (box.min().x() + box.max().x() + 1) / 2.0;
    double z = (box.min().z() + box.max().z() + 1) / 2.0;
    double y = box.min().y();
    context
        .camera()
        .requestMove(
            new Workspace.CameraPlace(
                new Workspace.Point(x, y + 20, z + 12), new Workspace.Point(x, y, z)));
  }

  private void refresh() {
    Tokens tokens = context.tokens();
    rows.removeAll();
    rows.setOpaque(false);
    int space = tokens.size("space-12");
    rows.setBorder(BorderFactory.createEmptyBorder(space, space, space, space));
    var selected = garden.selected();
    if (selected.isEmpty()) {
      rows.add(label(garden.problem().isEmpty() ? "Select a path." : garden.problem(), "ui-body"));
    }
    for (var path : garden.paths()) {
      var box = path.box();
      long wide = box.max().x() - box.min().x() + 1;
      long deep = box.max().z() - box.min().z() + 1;
      var font = selected.equals(Optional.of(path)) ? "ui-title" : "ui-body";
      rows.add(label(path.name() + "   " + wide + " × " + deep + " at Y " + box.min().y(), font));
    }
    status.setBorder(rows.getBorder());
    status.setFont(tokens.type("ui-small"));
    status.setForeground(tokens.color("text-secondary"));
    rows.revalidate();
    rows.repaint();

    heightRow.setVisible(selected.isPresent());
    selected.ifPresent(path -> height.setValue(path.box().min().y()));
    context.refreshActionAvailability();
  }

  private JLabel label(String text, String font) {
    var label = new JLabel(text);
    label.setFont(context.tokens().type(font));
    label.setForeground(context.tokens().color("text-primary"));
    label.setBorder(BorderFactory.createEmptyBorder(0, 0, context.tokens().size("space-8"), 0));
    return label;
  }

  /** Offers the new height for review. The field shows it once the design has it. */
  private void proposeHeight(long y) {
    var path = garden.selected().orElseThrow();
    var box = path.box();
    if (y == box.min().y()) return;
    String before = line(box, box.min().y());
    String after = line(box, y);
    context
        .proposedEdits()
        .review(
            new ProposedEdits.Proposal(
                "Move " + path.name() + " to Y " + y,
                List.of(
                    new ProposedEdits.Replace(
                        path.file(), path.text(), path.text().replace(before, after)))));
  }

  private static String line(Jobs.Box box, long y) {
    return "min = [%d, %d, %d] max = [%d, %d, %d]"
        .formatted(box.min().x(), y, box.min().z(), box.max().x(), y, box.max().z());
  }
}
