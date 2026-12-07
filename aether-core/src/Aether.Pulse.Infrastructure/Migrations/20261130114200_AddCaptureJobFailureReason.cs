using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Aether.Pulse.Infrastructure.Migrations;

public partial class AddCaptureJobFailureReason : Migration
{
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "failure_reason",
            schema: "dydanmaku",
            table: "capture_jobs",
            type: "text",
            nullable: true);
    }

    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "failure_reason",
            schema: "dydanmaku",
            table: "capture_jobs");
    }
}
