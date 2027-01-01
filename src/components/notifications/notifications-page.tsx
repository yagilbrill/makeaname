import { getI18n } from "@/i18n/server";
import { listNotifications } from "@/lib/data/notifications";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody } from "@/components/ui/card";
import { NotificationList } from "./notification-list";

export async function NotificationsPage({ userId }: { userId: string }) {
  const { t, dict, locale } = await getI18n();
  const rows = await listNotifications(userId);
  const unread = rows.filter((r) => !r.read_at).length;
  return (
    <>
      <PageHeader title={t("notifications.title")} subtitle={t("notifications.subtitle", { count: unread })} />
      <Card>
        <CardBody className="pt-5">
          <NotificationList rows={rows} dict={dict} locale={locale} />
        </CardBody>
      </Card>
    </>
  );
}
