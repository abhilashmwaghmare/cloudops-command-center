import { CloudWatchClient, GetMetricStatisticsCommand } from '@aws-sdk/client-cloudwatch';
import { env } from '../config/env';

export interface AwsCloudWatchResult {
  enabled: boolean;
  appMode: string;
  dataSource: 'AWS_CLOUDWATCH' | 'DISABLED';
  instanceId: string | null;
  region: string;
  metrics: {
    cpuUtilizationPercent: number | null;
    networkInBytes: number | null;
    networkOutBytes: number | null;
  };
  message: string;
  fetchedAt: string;
}

export class CloudWatchAdapter {
  async fetchEc2Metrics(): Promise<AwsCloudWatchResult> {
    const now = new Date();
    if (env.APP_MODE !== 'AWS_MODE' || env.AWS_CLOUDWATCH_ENABLED !== 'true' || !env.AWS_INSTANCE_ID) {
      return {
        enabled: false,
        appMode: env.APP_MODE,
        dataSource: 'DISABLED',
        instanceId: env.AWS_INSTANCE_ID || null,
        region: env.AWS_REGION,
        metrics: { cpuUtilizationPercent: null, networkInBytes: null, networkOutBytes: null },
        message:
          'AWS CloudWatch live metrics are disabled (requires APP_MODE=AWS_MODE, AWS_CLOUDWATCH_ENABLED=true, AWS_INSTANCE_ID, and EC2 IAM Role).',
        fetchedAt: now.toISOString(),
      };
    }

    const client = new CloudWatchClient({ region: env.AWS_REGION });
    const startTime = new Date(now.getTime() - 15 * 60 * 1000);

    const queryMetric = async (metricName: string): Promise<number | null> => {
      const res = await client.send(
        new GetMetricStatisticsCommand({
          Namespace: env.AWS_CLOUDWATCH_NAMESPACE,
          MetricName: metricName,
          Dimensions: [{ Name: 'InstanceId', Value: env.AWS_INSTANCE_ID }],
          StartTime: startTime,
          EndTime: now,
          Period: 300,
          Statistics: ['Average'],
        }),
      );
      const sorted = (res.Datapoints || []).sort(
        (a, b) => (b.Timestamp?.getTime() || 0) - (a.Timestamp?.getTime() || 0),
      );
      return sorted[0]?.Average !== undefined ? Number(sorted[0].Average.toFixed(2)) : null;
    };

    const [cpuUtilizationPercent, networkInBytes, networkOutBytes] = await Promise.all([
      queryMetric('CPUUtilization'),
      queryMetric('NetworkIn'),
      queryMetric('NetworkOut'),
    ]);

    return {
      enabled: true,
      appMode: env.APP_MODE,
      dataSource: 'AWS_CLOUDWATCH',
      instanceId: env.AWS_INSTANCE_ID,
      region: env.AWS_REGION,
      metrics: { cpuUtilizationPercent, networkInBytes, networkOutBytes },
      message: 'Live EC2 metrics retrieved via EC2 IAM Instance Role.',
      fetchedAt: now.toISOString(),
    };
  }
}
